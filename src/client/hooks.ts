"use client";

import { useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { useEffect, useRef } from "react";
import { api, type DevHook, type DevKey, type DevUsage, type Memory, type ShareLink, type Team, type TemplateCard, type TemplateDetail, type Agent, type RunCard, type RunDetail, type Workflow, type Asset, type Billing, type Brand, type Character, type CharacterDetail, type FilmCard, type Job, type Look, type Me, type ModelStatus, type Plan, type PlanCard, type Product, type ProductDetail, type Project, type ProjectCard, type DesignCard, type DesignDetail, type Usage, type WorldCard, type WorldDetail } from "./api";

export const LIVE_MS = 2_500;
export const isActive = (job: Pick<Job, "status">): boolean => job.status === "queued" || job.status === "processing";

export const useMe = () => useQuery({ queryKey: ["me"], queryFn: () => api<Me>("/me") });
export const useProjects = (archived = false) => useQuery({ queryKey: ["projects", archived], queryFn: () => api<ProjectCard[]>(`/projects?archived=${archived ? 1 : 0}`) });
export const useProject = (id: string) => useQuery({ queryKey: ["project", id], queryFn: () => api<Project>(`/projects/${id}`) });
export const useBrands = () => useQuery({ queryKey: ["brands"], queryFn: () => api<Brand[]>("/brands") });
export const useCharacters = () => useQuery({ queryKey: ["characters"], queryFn: () => api<Character[]>("/characters") });
export const useCharacter = (id: string) => useQuery({ queryKey: ["character", id], queryFn: () => api<CharacterDetail>(`/characters/${id}`), refetchInterval: (q) => (q.state.data?.jobs.some(isActive) ? LIVE_MS : false) });
export const useLooks = () => useQuery({ queryKey: ["looks"], queryFn: () => api<Look[]>("/looks") });
export const useProducts = () => useQuery({ queryKey: ["products"], queryFn: () => api<Product[]>("/products") });
export const useProduct = (id: string) => useQuery({ queryKey: ["product", id], queryFn: () => api<ProductDetail>(`/products/${id}`), refetchInterval: (q) => (q.state.data?.jobs.some(isActive) ? LIVE_MS : false) });
export const useDesigns = () => useQuery({ queryKey: ["designs"], queryFn: () => api<DesignCard[]>("/designs") });
export const useDesign = (id: string) => useQuery({ queryKey: ["design", id], queryFn: () => api<DesignDetail>(`/designs/${id}`), refetchInterval: (q) => (q.state.data?.jobs.some(isActive) ? LIVE_MS : false) });
export const useWorlds = () => useQuery({ queryKey: ["worlds"], queryFn: () => api<WorldCard[]>("/worlds") });
export const useWorld = (id: string) => useQuery({ queryKey: ["world", id], queryFn: () => api<WorldDetail>(`/worlds/${id}`), refetchInterval: (q) => (q.state.data?.jobs.some(isActive) ? LIVE_MS : false) });
export const useWorkflows = () => useQuery({ queryKey: ["workflows"], queryFn: () => api<Workflow[]>("/workflows") });
export const useWorkflow = (id: string) => useQuery({ queryKey: ["workflow", id], queryFn: () => api<Workflow>(`/workflows/${id}`), staleTime: Infinity });
export const useAgents = () => useQuery({ queryKey: ["agents"], queryFn: () => api<Agent[]>("/agents") });
export const useRuns = (query = "") => useQuery({ queryKey: ["runs", query], queryFn: () => api<RunCard[]>(`/runs?limit=30${query}`), refetchInterval: (q) => (q.state.data?.some((r) => r.status === "running") ? LIVE_MS : false) });
export const useRun = (id: string) => useQuery({ queryKey: ["run", id], queryFn: () => api<RunDetail>(`/runs/${id}`), refetchInterval: (q) => (q.state.data?.status === "running" ? LIVE_MS : false) });
export const useTeam = () => useQuery({ queryKey: ["team"], queryFn: () => api<Team>("/team") });
export const useShares = (projectId: string) => useQuery({ queryKey: ["shares", projectId], queryFn: () => api<ShareLink[]>(`/projects/${projectId}/shares`) });
export const useTemplates = (query = "") => useQuery({ queryKey: ["templates", query], queryFn: () => api<TemplateCard[]>(`/templates${query}`) });
export const useTemplate = (id: string | null) => useQuery({ queryKey: ["template", id], queryFn: () => api<TemplateDetail>(`/templates/${id}`), enabled: id !== null });
export const useMemory = () => useQuery({ queryKey: ["memory"], queryFn: () => api<Memory>("/memory") });
export const useDevKeys = () => useQuery({ queryKey: ["dev-keys"], queryFn: () => api<DevKey[]>("/developers/keys") });
export const useDevUsage = () => useQuery({ queryKey: ["dev-usage"], queryFn: () => api<DevUsage>("/developers/usage") });
export const useDevHooks = () => useQuery({ queryKey: ["dev-hooks"], queryFn: () => api<DevHook[]>("/developers/hooks") });
export const useFilms = () => useQuery({ queryKey: ["films"], queryFn: () => api<FilmCard[]>("/films") });
export const usePlans = () => useQuery({ queryKey: ["plans"], queryFn: () => api<PlanCard[]>("/plans") });
export const useModels = () => useQuery({ queryKey: ["models"], queryFn: () => api<ModelStatus[]>("/models"), staleTime: 60_000 });
export const useBilling = () => useQuery({ queryKey: ["billing"], queryFn: () => api<Billing>("/billing") });
export const useUsage = () => useQuery({ queryKey: ["usage"], queryFn: () => api<Usage>("/usage") });
export const useAssets = (query = "") => useQuery({ queryKey: ["assets", query], queryFn: () => api<Asset[]>(`/assets?limit=100${query}`) });

/** Everything that moves when a job starts or ends. */
export function refreshWork(client: QueryClient): void {
  for (const key of ["me", "jobs", "assets", "projects", "billing", "usage"]) void client.invalidateQueries({ queryKey: [key] });
}

/** Tells the rest of the app when a running job ends. */
export function useNoticeEndings(jobs: Job[] | undefined): void {
  const client = useQueryClient();
  const before = useRef<number>(0);
  const active = jobs?.filter(isActive).length ?? 0;
  useEffect(() => {
    if (active < before.current) for (const key of ["me", "assets", "projects", "billing", "usage"]) void client.invalidateQueries({ queryKey: [key] });
    before.current = active;
  }, [active, client]);
}

export function useJobs(query = "") {
  const result = useQuery({ queryKey: ["jobs", query], queryFn: () => api<Job[]>(`/jobs?limit=60${query}`), refetchInterval: (q) => (q.state.data?.some(isActive) ? LIVE_MS : false) });
  useNoticeEndings(result.data);
  return result;
}

export function usePlan(id: string) {
  const result = useQuery({ queryKey: ["plan", id], queryFn: () => api<Plan>(`/plans/${id}`), refetchInterval: (q) => (q.state.data?.jobs.some(isActive) ? LIVE_MS : false) });
  useNoticeEndings(result.data?.jobs);
  return result;
}
