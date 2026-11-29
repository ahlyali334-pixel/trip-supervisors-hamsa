import { createContext, useContext } from 'react';

export const UserCtx = createContext({ role: 'staff' });
export const useUser = () => useContext(UserCtx);
export const useCanSend = () => { const u = useContext(UserCtx); return u.role === 'admin' || !!u.can_send; };
export const useIsAdmin = () => useContext(UserCtx).role === 'admin';
