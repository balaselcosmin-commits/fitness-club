// Pornește o singură dată un MongoDB temporar pentru toate testele. Este replica set
// (cu un singur nod) pentru că tranzacțiile nu funcționează pe un server simplu.
import { MongoMemoryReplSet } from 'mongodb-memory-server';

export default async function setup(project) {
  const replSet = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
  project.provide('mongoUri', replSet.getUri());
  return () => replSet.stop();
}
