import { User } from '../models/index.js';
import { AppError } from '../utils/AppError.js';
import { hashPassword, verifyPassword } from '../utils/password.js';
import { signToken } from '../utils/token.js';

export async function register({ password, ...profile }) {
  const passwordHash = await hashPassword(password);
  try {
    const user = await User.create({ ...profile, passwordHash, role: 'member' });
    return { user, token: signToken(user._id) };
  } catch (error) {
    // Ne bazăm pe indexul unic, nu pe o căutare prealabilă: două cereri simultane nu pot crea același cont.
    if (error.code === 11000) throw new AppError(409, 'Există deja un cont cu această adresă de e-mail.');
    throw error;
  }
}

export async function login({ email, password }) {
  const user = await User.findOne({ email }).select('+passwordHash');
  // Același mesaj pentru e-mail inexistent și parolă greșită, ca să nu dezvăluim cine are cont.
  if (!(await verifyPassword(password, user?.passwordHash))) {
    throw new AppError(401, 'E-mail sau parolă incorectă.');
  }
  if (!user.active) throw new AppError(403, 'Contul este dezactivat. Contactați administratorul clubului.');
  return { user, token: signToken(user._id) };
}
