import { create } from 'zustand';
import type { UserRole } from '../types';
export const credentials = { student: ['25B11CS001', 'Student@123'], driver: ['DRIVER001', 'Driver@123'], admin: ['ADMIN001', 'Admin@123'] } as const;
type Session = UserRole | 'demo';
const key = 'campusconnect-login-v2';
function restore(): Session | null {
  const value = sessionStorage.getItem(key) ?? localStorage.getItem(key);
  return value === 'student' || value === 'driver' || value === 'admin' || value === 'demo' ? value : null;
}
export const useSession = create<{ session: Session | null; login: (role: Session, remember?: boolean) => void; logout: () => void }>((set) => ({
  session: restore(),
  login: (role, remember = false) => { localStorage.removeItem(key); sessionStorage.removeItem(key); (remember ? localStorage : sessionStorage).setItem(key, role); set({ session: role }); },
  logout: () => { localStorage.removeItem(key); sessionStorage.removeItem(key); set({ session: null }); },
}));
