import { generateFixtureMedia } from '../../scripts/generate-fixture-media';

export default async function setup(): Promise<void> {
  await generateFixtureMedia();
}
