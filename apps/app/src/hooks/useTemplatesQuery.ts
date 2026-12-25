"use client";
import {
	createTemplateEntity,
	deleteTemplateEntity,
	fetchTemplatesList,
	type Template,
	updateTemplateEntity,
} from "@sitecue/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { getCachedAuthUser } from "@/hooks/useAuthQuery";
import { createClient } from "@/utils/supabase/client";

export const TEMPLATES_QUERY_KEY = ["templates"];

export function useFetchTemplates(initialData?: Template[]) {
	return useQuery({
		queryKey: TEMPLATES_QUERY_KEY,
		initialData,
		queryFn: async () => {
			const supabase = createClient();
			return await fetchTemplatesList(supabase);
		},
	});
}

export function useCreateTemplate() {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: async (newTemplate: Partial<Template>) => {
			const supabase = createClient();
			const user = await getCachedAuthUser(queryClient, supabase);
			if (!user) throw new Error("User not authenticated");
			return await createTemplateEntity(supabase, user.id, newTemplate);
		},
		onSuccess: (newTemplate) => {
			queryClient.setQueriesData<Template[]>(
				{ queryKey: TEMPLATES_QUERY_KEY },
				(old) => {
					if (!old) return [newTemplate];
					return [...old.filter((t) => t.id !== newTemplate.id), newTemplate];
				},
			);
			queryClient.invalidateQueries({ queryKey: TEMPLATES_QUERY_KEY });
		},
	});
}

export function useUpdateTemplate() {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: async ({
			id,
			updates,
		}: {
			id: string;
			updates: Partial<Template>;
		}) => {
			const supabase = createClient();
			return await updateTemplateEntity(supabase, id, updates);
		},
		onSuccess: (updatedTemplate) => {
			queryClient.setQueriesData<Template[]>(
				{ queryKey: TEMPLATES_QUERY_KEY },
				(old) => {
					if (!old) return old;
					return old.map((template) =>
						template.id === updatedTemplate.id ? updatedTemplate : template,
					);
				},
			);
			queryClient.invalidateQueries({ queryKey: TEMPLATES_QUERY_KEY });
		},
	});
}

export function useDeleteTemplate() {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: async (id: string) => {
			const supabase = createClient();
			return await deleteTemplateEntity(supabase, id);
		},
		onSuccess: (deletedId) => {
			queryClient.setQueriesData<Template[]>(
				{ queryKey: TEMPLATES_QUERY_KEY },
				(old) => {
					if (!old) return old;
					return old.filter((template) => template.id !== deletedId);
				},
			);
			queryClient.invalidateQueries({ queryKey: TEMPLATES_QUERY_KEY });
		},
	});
}
