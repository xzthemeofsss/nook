import type { ElectrobunConfig } from "electrobun";

export default {
	app: {
		name: "Kaneo",
		identifier: "site.neight.kaneo.electrobun",
		version: "0.1.0",
		description: "Electrobun desktop wrapper for self-hosted Kaneo",
	},
	runtime: {
		exitOnLastWindowClosed: false,
	},
	build: {
		mainProcess: "bun",
		bun: {
			entrypoint: "src/bun/index.ts",
		},
		mac: {
			bundleCEF: false,
			defaultRenderer: "native",
			icons: "icon.iconset",
		},
		linux: {
			bundleCEF: false,
		},
		win: {
			bundleCEF: false,
		},
	},
	release: {
		updateAuthority: "none",
		generatePatch: false,
	},
} satisfies ElectrobunConfig;
