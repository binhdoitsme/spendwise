import { appConfig } from "@/config/appConfig";
import { UserPayload } from "../../application/dto/dtos.types";

export async function getCurrentUserId(headerStore: Headers) {
  const raw = headerStore.get(appConfig.userIdHeader);
  // The proxy may forward an empty or non-JSON header (e.g. "undefined"
  // from JSON.stringify(undefined)); treat those as "no user" rather than
  // crashing the layout.
  if (!raw || raw === "undefined") {
    return undefined;
  }
  try {
    const { userId } = JSON.parse(raw) as UserPayload;
    return userId;
  } catch {
    return undefined;
  }
}
