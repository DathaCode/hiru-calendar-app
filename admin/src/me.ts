import { createContext, useContext } from 'react';
import type { Me } from './types';

export const MeContext = createContext<Me | null>(null);

/** The signed-in staff member and what they may do. */
export const useMe = () => useContext(MeContext)!;
