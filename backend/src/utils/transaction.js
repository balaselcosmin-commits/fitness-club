import mongoose from 'mongoose';

/**
 * Rulează `work(session)` într-o tranzacție: se salvează tot sau nimic.
 * Dacă două tranzacții scriu același document, MongoDB o oprește pe una, iar driverul o reia
 * de la început, cu datele noi. De aceea `work` trebuie să recitească tot ce verifică.
 */
export async function inTransaction(work) {
  let result;
  await mongoose.connection.transaction(async (session) => {
    result = await work(session);
  });
  return result;
}
