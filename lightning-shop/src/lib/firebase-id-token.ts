import { createRemoteJWKSet, jwtVerify, type JWTPayload } from 'jose';

const PROJECT_ID = 'tester-ec75c';
const JWKS = createRemoteJWKSet(
  new URL('https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com'),
);

export type FirebaseIdTokenPayload = JWTPayload & {
  email?: string;
  email_verified?: boolean;
  user_id?: string;
  sub?: string;
};

export async function verifyFirebaseIdToken(token: string): Promise<FirebaseIdTokenPayload> {
  const { payload } = await jwtVerify(token, JWKS, {
    issuer: `https://securetoken.google.com/${PROJECT_ID}`,
    audience: PROJECT_ID,
  });
  return payload as FirebaseIdTokenPayload;
}
