"use client";

import { createAuthClient } from "better-auth/react";

export const auth = createAuthClient({ basePath: "/api/auth" });
