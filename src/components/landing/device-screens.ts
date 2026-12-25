// Which screen shows on which device, per edition. Order matches the scenes:
// first phone (scenes 0-1), tablet (2), TV-sized display (3), second phone (4), laptop (5).
import type { MotionValue } from "motion/react";
import type { Edition } from "@/lib/plans";
import { CounterScreen, DashboardScreen, StationScreen, StockScreen, TvScreen } from "./screens";
import { FloorScreen, KitchenScreen, OutletsScreen, ReviewScreen, WaiterScreen } from "./screens-restaurant";

type ScreenC = (props: { p: MotionValue<number> }) => React.ReactNode;
export type DeviceScreens = { phone: ScreenC; tablet: ScreenC; tv: ScreenC; phone2: ScreenC; laptop: ScreenC };

export const SCREENS: Record<Edition, DeviceScreens> = {
  tea_shop: { phone: CounterScreen, tablet: StationScreen, tv: TvScreen, phone2: StockScreen, laptop: DashboardScreen },
  restaurant: { phone: WaiterScreen, tablet: KitchenScreen, tv: FloorScreen, phone2: ReviewScreen, laptop: OutletsScreen },
};
