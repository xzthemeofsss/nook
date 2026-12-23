import type { ElectrobunConfig } from "electrobun";

export default {
	app: {
		name: "Nook",
		identifier: "site.neight.nook.desktop",
		version: "0.1.0",
		description: "Desktop client for Nook",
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
