// Only admins and owners use the web admin (Figma PID3: "Admin & owner login").
export const WEB_ROLES = ["admin", "owner"] as const;

/** Thrown when a supervisor or worker tries to log in to the web admin. */
export class NotAllowedOnWeb extends Error {}
