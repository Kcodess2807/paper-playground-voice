"use client";
import { Analytics } from "@vercel/analytics/next";

/** Counts page views. What people search for, and the settings they share, sit after ? and # in the address, so those are cut off first. */
export const Visits = () => <Analytics beforeSend={(e) => ({ ...e, url: e.url.split(/[?#]/)[0] })} />;
