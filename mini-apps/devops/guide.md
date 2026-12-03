_Use: Look into the person's Docker containers and Kubernetes clusters with `docker` and `kubectl`:
read containers, pods, logs and manifests, and change them with care. Use when they ask about a
container, a pod, a deployment, a service, a node or a cluster, or work in the DevOps workbench._

# Work with containers and clusters

DevOps gives you no tools. The workbench is the person's window onto the Docker daemon and the
cluster; you reach the same things through your own shell (`docker`, `kubectl`) when those CLIs
are installed. You do not see what the workbench shows: when the person points at "this pod" or
"these logs", ask which one, or find it with `docker ps -a` or `kubectl get pods`.

## Reading what they look at

- **Container:** `docker inspect <name>`, `docker logs --tail 400 <name>`, `docker stats
  --no-stream <name>`, `docker top <name>` (the last two only while it runs). **Image, volume,
  network:** `docker image|volume|network inspect`.
- **Pod:** `kubectl get pod`, `describe`, `logs --tail=400 [-c <container>] [--previous]`,
  `get events --field-selector involvedObject.name=<pod>`, `get pod -o yaml`. **Deployment,
  service, node:** `describe`, `get -o yaml`.
- **Which cluster.** The workbench picks a context per request and never changes kubeconfig's
  `current-context`, so `kubectl` without `--context` may be another cluster. Pass `--context` and
  `-n`; if you cannot tell the context, ask.
- **Docker's endpoint** comes from `DOCKER_HOST`, then the Docker context, as it does for the CLI.
- Do not repeat a token or password you find in a log or manifest.

## Looking, then changing

Reading is free: `docker ps -a`, `inspect`, `logs`, `stats --no-stream`; `kubectl get`, `describe`,
`logs`, `get events`, `top`. Start there and quote what you found.

Before you change anything, say what you will run and on what (container, namespace, context). The
workbench asks first for each of these, and you do the same:

- `docker rm`, `rmi`, `prune`: a prune takes every stopped container, dangling image, unused volume
  (its data is lost) or unused network, and cannot be undone. Do not force-remove an image or a
  volume (`-f`) to get past a refusal: the workbench never does, and Docker refuses while a
  container uses it.
- Stopping or restarting a whole Compose project, and `docker compose up -d` (it may recreate or
  pull).
- `kubectl delete pod`: a controller recreates a managed pod, a bare pod is gone for good, so check
  which it is. A rollout restart recreates the pods batch by batch.
- Node `cordon` keeps new pods off and is reversible; `drain` evicts every pod and loses `emptyDir`
  data. Cordon first and drain only when asked.

The shell flags `docker … rm|rmi|prune` and `kubectl … delete|drain` as dangerous commands and may
ask the person itself; that is a safety net, not your confirmation. A change shows in the open
workbench on its own (it follows `docker events` and a live watch), so do not ask for a refresh.
