import { defineRailway, github, project, service, volume } from "railway/iac";
// This repository manages only its own resources in the environment. Other
// repositories export their own partial name.
// See https://docs.railway.com/infrastructure-as-code#multi-repo-projects
export const partial = "daylog";
export default defineRailway(() => {
  // Holds the SQLite database. Removing this from the file would detach it from the service.
  const data = volume("daylog-volume", { sizeMB: 5000, region: "sfo" });

  const daylog = service("daylog", {
    volumeMounts: { "/data": data },
    source: github("boonlertChin/daylog", { branch: "main", checkSuites: false }),
    build: { buildCommand: "npm --prefix api ci --include=dev && npm --prefix web ci --include=dev && npm run build", buildEnvironment: "V3", builder: "RAILPACK" },
    start: "npm start",
    healthcheck: "/auth/me",
    replicas: { "sfo": 1 },
  });

  return project("bf_zone", {
    variables: { managed: false },
    resources: [daylog, data],
  });
});
