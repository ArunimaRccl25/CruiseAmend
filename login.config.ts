import dotenv from 'dotenv';
dotenv.config();
 
// Export named constant (loginMap) and a typed key union LoginEnvKey
export const loginMap = {
  sit1: process.env.SIT1_LOGIN_URL,
  sit2: process.env.SIT2_LOGIN_URL,
  staging2: process.env.STAGING2_LOGIN_URL,
} as const;
 
export type LoginEnvKey = keyof typeof loginMap;
 
// ensure module behavior
export {};