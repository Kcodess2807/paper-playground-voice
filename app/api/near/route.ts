import { near } from "../../../lib/hear";

/** Which language to offer this visitor, from the state their request came from. The place is not kept or sent anywhere. */
export function GET(request: Request) {
  return Response.json(
    { language: near(request.headers.get("x-vercel-ip-country"), request.headers.get("x-vercel-ip-country-region")) ?? null },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
