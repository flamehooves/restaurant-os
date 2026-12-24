// Scroll timeline for the landing-page story. Progress 0..1 over the pinned section.
// Scene 0 = hero, 1 = counter, 2 = tea master, 3 = TV, 4 = stock, 5 = owner dashboard.
export const SCENES = 6;
export const S = 1 / SCENES;
/** Progress value at fraction `f` (0..1) through scene `scene` */
export const at = (scene: number, f: number) => (scene + f) * S;
