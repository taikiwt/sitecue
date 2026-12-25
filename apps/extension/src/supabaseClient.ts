import { createClient } from "@supabase/supabase-js";

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

const customStorageAdapter = {
	getItem: async (key: string) => {
		// Chrome拡張機能の環境かチェック
		if (
			typeof chrome !== "undefined" &&
			chrome.storage &&
			chrome.storage.local
		) {
			const result = await chrome.storage.local.get(key);
			return (result[key] as string) || null;
		}
		// 普通のブラウザ環境なら localStorage を使用
		if (typeof localStorage !== "undefined") {
			return localStorage.getItem(key);
		}
		return null;
	},
	setItem: async (key: string, value: string) => {
		if (
			typeof chrome !== "undefined" &&
			chrome.storage &&
			chrome.storage.local
		) {
			await chrome.storage.local.set({ [key]: value });
			return;
		}
		if (typeof localStorage !== "undefined") {
			localStorage.setItem(key, value);
		}
	},
	removeItem: async (key: string) => {
		if (
			typeof chrome !== "undefined" &&
			chrome.storage &&
			chrome.storage.local
		) {
			await chrome.storage.local.remove(key);
			return;
		}
		if (typeof localStorage !== "undefined") {
			localStorage.removeItem(key);
		}
	},
};

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
	auth: {
		storage: customStorageAdapter,
		autoRefreshToken: true,
		persistSession: true,
		detectSessionInUrl: true,
	},
});

const GUEST_TABLE_STORAGE_KEYS: Record<string, string> = {
	sitecue_notes: "sitecue_guest_notes",
	sitecue_domain_settings: "sitecue_guest_domain_settings",
	sitecue_links: "sitecue_guest_links",
};

type LocalRecord = Record<string, unknown>;

async function getLocalStorage(key: string): Promise<LocalRecord[]> {
	if (typeof chrome !== "undefined" && chrome.storage && chrome.storage.local) {
		const res = await chrome.storage.local.get(key);
		return (res[key] as LocalRecord[]) || [];
	}
	if (typeof localStorage !== "undefined") {
		const res = localStorage.getItem(key);
		return res ? (JSON.parse(res) as LocalRecord[]) : [];
	}
	return [];
}

async function setLocalStorage(
	key: string,
	data: LocalRecord[],
): Promise<void> {
	if (typeof chrome !== "undefined" && chrome.storage && chrome.storage.local) {
		await chrome.storage.local.set({ [key]: data });
		return;
	}
	if (typeof localStorage !== "undefined") {
		localStorage.setItem(key, JSON.stringify(data));
	}
}

export const localClient = {
	rpc: async (fnName: string, params: Record<string, unknown> = {}) => {
		if (fnName === "get_extension_note_metadatas") {
			const rawNotes = await getLocalStorage("sitecue_guest_notes");
			const pDomain = String(params.p_domain ?? "");
			const pExact = String(params.p_exact ?? "");
			const pIncludeInbox = Boolean(params.p_include_inbox);
			const matched = rawNotes
				.filter((n) => {
					if ((n.deleted_at ?? null) !== null) return false;
					if (n.scope === "draft" || (n.draft_id ?? null) !== null) {
						return false;
					}
					return (
						(n.scope === "domain" && n.url_pattern === pDomain) ||
						(n.scope === "exact" && n.url_pattern === pExact) ||
						(pIncludeInbox && n.scope === "inbox")
					);
				})
				.sort((a, b) => {
					const orderDiff =
						Number(a.sort_order ?? 0) - Number(b.sort_order ?? 0);
					if (orderDiff !== 0) return orderDiff;
					return (
						new Date(String(a.created_at ?? 0)).getTime() -
						new Date(String(b.created_at ?? 0)).getTime()
					);
				});
			return { data: matched, error: null };
		}

		if (fnName === "get_quick_links_for_domain") {
			const rawLinks = await getLocalStorage("sitecue_guest_links");
			const pDomain = String(params.p_domain ?? "");
			const matched = rawLinks
				.filter((l) => l.domain === pDomain || l.type === "env")
				.sort(
					(a, b) =>
						new Date(String(a.created_at ?? 0)).getTime() -
						new Date(String(b.created_at ?? 0)).getTime(),
				);
			return { data: matched, error: null };
		}

		return { data: null, error: null };
	},
	from: (table: string) => {
		const key = GUEST_TABLE_STORAGE_KEYS[table] ?? null;
		const builder = {
			_filters: [] as Array<{
				type: "eq" | "not" | "neq" | "in" | "is";
				col: string;
				val: unknown;
			}>,
			_limitNum: null as number | null,
			_expectSingle: false,
			_countHead: false,
			select: function (
				_fields?: string,
				opts?: { count?: string; head?: boolean },
			) {
				if (opts?.head) {
					this._countHead = true;
				}
				return this;
			},
			or: function (_expr: string) {
				return this;
			},
			order: function (_col: string, _opts?: Record<string, unknown>) {
				return this;
			},
			limit: function (num: number) {
				this._limitNum = num;
				return this;
			},
			in: function (col: string, vals: unknown[]) {
				this._filters.push({ type: "in", col, val: vals });
				return this;
			},
			eq: function (col: string, val: unknown) {
				this._filters.push({ type: "eq", col, val });
				return this;
			},
			neq: function (col: string, val: unknown) {
				this._filters.push({ type: "neq", col, val });
				return this;
			},
			not: function (col: string, op: string, val: unknown) {
				if (op === "eq") {
					this._filters.push({ type: "not", col, val });
				}
				return this;
			},
			is: function (col: string, val: null) {
				this._filters.push({ type: "is", col, val });
				return this;
			},
			maybeSingle: function () {
				this._expectSingle = true;
				return this;
			},
			single: function () {
				this._expectSingle = true;
				return this;
			},
			// biome-ignore lint/suspicious/noThenProperty: mimicking Supabase PostgrestBuilder Thenable
			then: function <TResult>(
				onfulfilled?: (value: {
					data: unknown;
					count?: number;
					error: null;
				}) => TResult | PromiseLike<TResult>,
			) {
				const promise = (
					key ? getLocalStorage(key) : Promise.resolve([] as LocalRecord[])
				).then((rawData) => {
					let filteredData = [...rawData];
					for (const filter of this._filters) {
						if (filter.type === "eq") {
							filteredData = filteredData.filter(
								(item) => item[filter.col] === filter.val,
							);
						} else if (filter.type === "not" || filter.type === "neq") {
							filteredData = filteredData.filter(
								(item) => item[filter.col] !== filter.val,
							);
						} else if (filter.type === "in") {
							filteredData = filteredData.filter(
								(item) =>
									Array.isArray(filter.val) &&
									filter.val.includes(item[filter.col]),
							);
						} else if (filter.type === "is") {
							filteredData = filteredData.filter(
								(item) => (item[filter.col] ?? null) === filter.val,
							);
						}
					}
					if (this._countHead) {
						return {
							data: null,
							count: filteredData.length,
							error: null,
						};
					}
					if (this._limitNum !== null) {
						filteredData = filteredData.slice(0, this._limitNum);
					}
					if (this._expectSingle) {
						return { data: filteredData[0] ?? null, error: null };
					}
					return { data: filteredData, error: null };
				});
				return promise.then(onfulfilled);
			},
			insert: (insertData: object | object[]) => {
				const p = (
					key ? getLocalStorage(key) : Promise.resolve([] as LocalRecord[])
				).then(async (data) => {
					const normalized = (
						Array.isArray(insertData) ? insertData : [insertData]
					) as LocalRecord[];
					const inserted = normalized.map((item) => ({
						...item,
						id: item.id || crypto.randomUUID(),
						user_id: item.user_id || "guest-user",
						created_at: item.created_at || new Date().toISOString(),
						updated_at: new Date().toISOString(),
					}));
					if (key) {
						await setLocalStorage(key, [...data, ...inserted]);
					}
					return {
						data: Array.isArray(insertData) ? inserted : inserted[0],
						error: null,
					};
				});
				return {
					select: () => ({
						single: () =>
							p.then((res) => ({
								data: Array.isArray(res.data)
									? (res.data[0] ?? null)
									: res.data,
								error: null,
							})),
					}),
					// biome-ignore lint/suspicious/noThenProperty: mimicking Thenable
					then: <TResult>(
						onfulfilled?: (value: {
							data: unknown;
							error: null;
						}) => TResult | PromiseLike<TResult>,
					) => p.then(onfulfilled),
				};
			},
			upsert: (
				upsertData: object | object[],
				opts?: { onConflict?: string },
			) => {
				const conflictCols = (opts?.onConflict ?? "id")
					.split(",")
					.map((c) => c.trim())
					.filter(Boolean);
				const p = (
					key ? getLocalStorage(key) : Promise.resolve([] as LocalRecord[])
				).then(async (data) => {
					const incomingList = (
						Array.isArray(upsertData) ? upsertData : [upsertData]
					) as LocalRecord[];
					const nextData = [...data];
					const savedItems: LocalRecord[] = [];
					const nowIso = new Date().toISOString();
					for (const item of incomingList) {
						const matchIdx = nextData.findIndex((existing) =>
							conflictCols.every((col) => existing[col] === item[col]),
						);
						if (matchIdx >= 0) {
							const updated: LocalRecord = {
								...nextData[matchIdx],
								...item,
								updated_at: nowIso,
							};
							nextData[matchIdx] = updated;
							savedItems.push(updated);
						} else {
							const created: LocalRecord = {
								...item,
								id: item.id || crypto.randomUUID(),
								created_at: item.created_at || nowIso,
								updated_at: nowIso,
							};
							nextData.push(created);
							savedItems.push(created);
						}
					}
					if (key) {
						await setLocalStorage(key, nextData);
					}
					return {
						data: Array.isArray(upsertData) ? savedItems : savedItems[0],
						error: null,
					};
				});
				return {
					select: () => ({
						single: () =>
							p.then((res) => ({
								data: Array.isArray(res.data)
									? (res.data[0] ?? null)
									: res.data,
								error: null,
							})),
					}),
					// biome-ignore lint/suspicious/noThenProperty: mimicking Thenable
					then: <TResult>(
						onfulfilled?: (value: {
							data: unknown;
							error: null;
						}) => TResult | PromiseLike<TResult>,
					) => p.then(onfulfilled),
				};
			},
			update: (updateData: object) => ({
				eq: (col: string, val: unknown) => {
					const p = (
						key ? getLocalStorage(key) : Promise.resolve([] as LocalRecord[])
					).then(async (data) => {
						let updatedItem: LocalRecord | null = null;
						const nextData = data.map((item) => {
							if (item[col] === val) {
								updatedItem = {
									...item,
									...(updateData as LocalRecord),
									updated_at: new Date().toISOString(),
								};
								return updatedItem;
							}
							return item;
						});
						if (key) {
							await setLocalStorage(key, nextData);
						}
						return { data: updatedItem, error: null };
					});
					return {
						select: () => ({
							single: () => p,
						}),
						// biome-ignore lint/suspicious/noThenProperty: mimicking Thenable
						then: <TResult>(
							onfulfilled?: (value: {
								data: LocalRecord | null;
								error: null;
							}) => TResult | PromiseLike<TResult>,
						) => p.then(onfulfilled),
					};
				},
			}),
			delete: () => ({
				eq: (col: string, val: unknown) => {
					const subDelete = {
						eq: (col2: string, val2: unknown) => {
							const p = (
								key
									? getLocalStorage(key)
									: Promise.resolve([] as LocalRecord[])
							).then(async (data) => {
								const nextData = data.filter(
									(item) => !(item[col] === val && item[col2] === val2),
								);
								if (key) {
									await setLocalStorage(key, nextData);
								}
								return { error: null };
							});
							return {
								// biome-ignore lint/suspicious/noThenProperty: mimicking Thenable
								then: <TResult>(
									onfulfilled?: (value: {
										error: null;
									}) => TResult | PromiseLike<TResult>,
								) => p.then(onfulfilled),
							};
						},
						// biome-ignore lint/suspicious/noThenProperty: mimicking Thenable
						then: <TResult>(
							onfulfilled?: (value: {
								error: null;
							}) => TResult | PromiseLike<TResult>,
						) => {
							const p = (
								key
									? getLocalStorage(key)
									: Promise.resolve([] as LocalRecord[])
							).then(async (data) => {
								const nextData = data.filter((item) => item[col] !== val);
								if (key) {
									await setLocalStorage(key, nextData);
								}
								return { error: null };
							});
							return p.then(onfulfilled);
						},
					};
					return subDelete;
				},
			}),
		};
		return builder;
	},
};
