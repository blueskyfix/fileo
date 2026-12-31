import { listenForErrors, onRouterTransitionStart } from "@/core/monitoring/sentry-client";

if (process.env.NODE_ENV === "production") listenForErrors();

export { onRouterTransitionStart };
