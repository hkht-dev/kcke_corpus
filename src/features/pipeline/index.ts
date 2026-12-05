/**
 * Stage 3 ↔ stage 4 pieces for other features. Import from "@/features/pipeline":
 *
 *   <Stage4Card kind="v" id={verseId} />            item pages — is there a stage 4 file, what is in it, links to both views
 *   <Stage4Dot kind="l" id={lectureId} />           lists — a 10 px status mark (filled / half / hollow / dashed); fetches one small shard
 *   const s4 = useStage4Lookup("l");                long lists, batched — one rows file per collection; <Stage4Dot … status={s4.get(id)} />
 *   <Stage4Pair path="verses/BG/BG_2_13.json" />    beside a stage 3 source file (source browser)
 *   <PipelineTeaser />                              home tile linking to /pipeline
 *
 * Kinds: "v" verse · "l" lecture/conversation · "t" letter · "b" book chapter · "s" song.
 * Routes (pipelineRoutes) live in ./routes; data hooks and URL helpers in @/lib/stage4.
 */
export { Stage4Card, Stage4Dot, Stage4Pair, PipelineTeaser } from "./embeds";
export { StatusBadge as Stage4StatusBadge } from "./parts";
export { useStage4Lookup, useStage4Status, useStage4For, s4To } from "@/lib/stage4";
export type { S4Kind, S4Status, S4RowStatus, S4Item } from "@/lib/stage4";
