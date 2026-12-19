import { Composition } from "remotion";
import { SignetVideo, TOTAL } from "./Video";

export function Root() {
  return <Composition id="Signet" component={SignetVideo} durationInFrames={TOTAL} fps={30} width={1920} height={1080} />;
}
