-- Migration 017: Tea Shop plan + automatic stock deduction on sale
-- Run in Supabase SQL Editor (after 016)

-- Orders remember when their stock was deducted, so it never happens twice
ALTER TABLE orders ADD COLUMN IF NOT EXISTS stock_deducted_at TIMESTAMPTZ;

-- Deduct ingredient stock for every active line of an order, using each menu item's recipe.
-- Recipe quantities are per portion; units are converted kg↔g and litres↔ml.
-- Returns the number of ingredient rows updated. Safe to call twice (second call is a no-op).
CREATE OR REPLACE FUNCTION deduct_stock_for_order(p_order_id UUID) RETURNS INT
LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
DECLARE
  n INT := 0;
BEGIN
  -- Claim the order (row lock) so concurrent calls can't both deduct
  UPDATE orders SET stock_deducted_at = NOW()
  WHERE id = p_order_id AND stock_deducted_at IS NULL;
  IF NOT FOUND THEN RETURN 0; END IF;

  WITH lines AS (
    SELECT oi.menu_item_id, lower(oi.name) AS lname, SUM(oi.quantity)::NUMERIC AS qty, o.outlet_id, ou.organization_id
    FROM order_items oi
    JOIN orders o   ON o.id = oi.order_id
    JOIN outlets ou ON ou.id = o.outlet_id
    WHERE oi.order_id = p_order_id
      AND COALESCE(oi.status, 'active') <> 'void'
    GROUP BY oi.menu_item_id, lower(oi.name), o.outlet_id, ou.organization_id
  ),
  usage AS (
    SELECT ri.ingredient_id,
      SUM(
        l.qty * ri.quantity_per_portion
        * CASE WHEN ri.unit IN ('kg', 'litres') THEN 1000 ELSE 1 END       -- recipe qty → g / ml
        / CASE WHEN i.unit IN ('kg', 'litres') THEN 1000 ELSE 1 END        -- → ingredient's unit
      ) AS amount
    FROM lines l
    JOIN recipes r ON r.organization_id = l.organization_id AND r.is_active
      AND (r.menu_item_id = l.menu_item_id
           OR (r.menu_item_id IS NOT NULL AND l.menu_item_id IS NULL
               AND r.menu_item_id IN (SELECT id FROM menu_items WHERE lower(name) = l.lname AND organization_id = l.organization_id)))
    JOIN recipe_ingredients ri ON ri.recipe_id = r.id
    JOIN ingredients i ON i.id = ri.ingredient_id AND i.outlet_id = l.outlet_id
    GROUP BY ri.ingredient_id
  )
  UPDATE ingredients i
  SET current_stock = GREATEST(0, i.current_stock - u.amount), updated_at = NOW()
  FROM usage u
  WHERE i.id = u.ingredient_id;

  GET DIAGNOSTICS n = ROW_COUNT;
  RETURN n;
END $$;

GRANT EXECUTE ON FUNCTION deduct_stock_for_order(UUID) TO authenticated;
