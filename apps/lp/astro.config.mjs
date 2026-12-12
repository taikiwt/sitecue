import sitemap from "@astrojs/sitemap";
import tailwindcss from "@tailwindcss/postcss";
import { defineConfig } from "astro/config";

export default defineConfig({
	site: "https://sitecue.app",
	i18n: {
		defaultLocale: "en",
		locales: ["en", "ja"],
		routing: {
			prefixDefaultLocale: false,
		},
	},
	integrations: [
		sitemap({
			i18n: {
				defaultLocale: "en",
				locales: {
					en: "en",
					ja: "ja",
				},
			},
		}),
	],
	vite: {
		css: {
			postcss: {
				plugins: [tailwindcss()],
			},
		},
	},
});
