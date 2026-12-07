import { adminClient } from "better-auth/client/plugins";
import { createAuthClient } from "better-auth/react";
import { ac, roles } from "@/lib/auth-permissions";
import { publicEnv } from "@/config/public-env";

export const authClient = createAuthClient({
  baseURL: publicEnv.NEXT_PUBLIC_APP_URL,
  plugins: [
    adminClient({
      ac,
      roles,
    }),
  ],
});
