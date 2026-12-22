import { spawnSync } from "node:child_process";
import { access, rm, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import sharp from "sharp";

interface CliOptions {
	fromPath: string | null;
}

interface RenderSize {
	width: number;
	height: number;
}

const TARGET_SIZE: RenderSize = {
	width: 1200,
	height: 630,
};

const SCALE_FACTOR = 2;
const CAPTURE_WINDOW_WIDTH = 1280;
const CAPTURE_WINDOW_HEIGHT = 800;

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const LP_ROOT = path.resolve(SCRIPT_DIR, "..");
const TEMPLATE_PATH = path.join(SCRIPT_DIR, "og-template.html");
const OUTPUT_PATH = path.join(LP_ROOT, "public", "og.png");

function parseArgs(argv: readonly string[]): CliOptions {
	let fromPath: string | null = null;
	for (let i = 0; i < argv.length; i += 1) {
		const arg = argv[i];
		if (arg === "--from") {
			const nextArg = argv[i + 1];
			if (!nextArg || nextArg.startsWith("--")) {
				throw new Error("Missing file path after --from");
			}
			fromPath = path.resolve(process.cwd(), nextArg);
			i += 1;
		}
	}
	return { fromPath };
}

async function fileExists(targetPath: string): Promise<boolean> {
	try {
		await access(targetPath);
		return true;
	} catch {
		return false;
	}
}

async function detectBrowserBinary(): Promise<string | null> {
	const envBin = process.env.CHROME_BIN?.trim();
	if (envBin) {
		return envBin;
	}

	const commandCandidates = [
		"google-chrome-stable",
		"google-chrome",
		"chromium",
		"chromium-browser",
		"brave",
		"brave-browser",
		"google-chrome-canary",
	];

	for (const cmd of commandCandidates) {
		const result = spawnSync("which", [cmd], { encoding: "utf-8" });
		if (result.status === 0 && result.stdout.trim().length > 0) {
			return result.stdout.trim();
		}
	}

	const fixedPaths = [
		"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
		"/Applications/Google Chrome Canary.app/Contents/MacOS/Google Chrome Canary",
		"/Applications/Brave Browser.app/Contents/MacOS/Brave Browser",
		"/Applications/Chromium.app/Contents/MacOS/Chromium",
	];

	for (const candidate of fixedPaths) {
		if (await fileExists(candidate)) {
			return candidate;
		}
	}

	return null;
}

async function captureWithHeadlessBrowser(
	browserBin: string,
	rawOutputPath: string,
): Promise<void> {
	const templateUrl = pathToFileURL(TEMPLATE_PATH).href;
	const headlessFlags = ["--headless=new", "--headless"];
	let lastError = "";

	for (const headlessFlag of headlessFlags) {
		const args = [
			headlessFlag,
			"--disable-gpu",
			"--hide-scrollbars",
			`--force-device-scale-factor=${SCALE_FACTOR}`,
			`--window-size=${CAPTURE_WINDOW_WIDTH},${CAPTURE_WINDOW_HEIGHT}`,
			"--default-background-color=ffffff",
			"--no-first-run",
			"--no-default-browser-check",
			`--screenshot=${rawOutputPath}`,
			templateUrl,
		];

		const result = spawnSync(browserBin, args, { encoding: "utf-8" });
		if (result.status === 0 && (await fileExists(rawOutputPath))) {
			return;
		}

		lastError =
			result.stderr?.trim() ||
			result.error?.message ||
			`Exit status: ${String(result.status)}`;
	}

	throw new Error(`Headless capture failed using ${browserBin}: ${lastError}`);
}

async function finalizeImage(
	inputPath: string,
	isHeadlessCapture: boolean,
): Promise<void> {
	const source = sharp(inputPath);
	const metadata = await source.metadata();
	const srcWidth = metadata.width ?? 0;
	const srcHeight = metadata.height ?? 0;

	if (srcWidth === 0 || srcHeight === 0) {
		throw new Error(`Invalid input image dimensions: ${inputPath}`);
	}

	let pipeline = sharp(inputPath);

	if (isHeadlessCapture) {
		const scaledWidth = TARGET_SIZE.width * SCALE_FACTOR;
		const scaledHeight = TARGET_SIZE.height * SCALE_FACTOR;

		if (srcWidth >= scaledWidth && srcHeight >= scaledHeight) {
			pipeline = pipeline
				.extract({
					left: 0,
					top: 0,
					width: scaledWidth,
					height: scaledHeight,
				})
				.resize(TARGET_SIZE.width, TARGET_SIZE.height, {
					kernel: sharp.kernel.lanczos3,
				});
		} else if (
			srcWidth >= TARGET_SIZE.width &&
			srcHeight >= TARGET_SIZE.height
		) {
			pipeline = pipeline.extract({
				left: 0,
				top: 0,
				width: TARGET_SIZE.width,
				height: TARGET_SIZE.height,
			});
		} else {
			pipeline = pipeline.resize(TARGET_SIZE.width, TARGET_SIZE.height, {
				fit: "cover",
				position: "left top",
			});
		}
	} else {
		pipeline = pipeline.resize(TARGET_SIZE.width, TARGET_SIZE.height, {
			fit: "cover",
			position: "centre",
			kernel: sharp.kernel.lanczos3,
		});
	}

	await pipeline
		.png({
			compressionLevel: 9,
			adaptiveFiltering: true,
		})
		.toFile(OUTPUT_PATH);
}

function printManualFallbackGuide(): void {
	console.error(
		[
			"",
			"Fallback instructions (manual capture):",
			`1. Open ${TEMPLATE_PATH} in Chrome (add ?guide=1 to inspect the 630x630 safe zone, then remove it).`,
			'2. In DevTools, select #og-canvas and run "Capture node screenshot".',
			"3. Run: bun apps/lp/scripts/generate-og.ts --from <captured-file.png>",
			"",
		].join("\n"),
	);
}

async function main(): Promise<void> {
	const { fromPath } = parseArgs(process.argv.slice(2));

	if (fromPath) {
		if (!(await fileExists(fromPath))) {
			throw new Error(`Input file not found: ${fromPath}`);
		}
		await finalizeImage(fromPath, false);
	} else {
		if (!(await fileExists(TEMPLATE_PATH))) {
			throw new Error(`Template file not found: ${TEMPLATE_PATH}`);
		}

		const browserBin = await detectBrowserBinary();
		if (!browserBin) {
			console.error(
				"No Chromium-based browser binary found (set CHROME_BIN to specify one).",
			);
			printManualFallbackGuide();
			process.exit(1);
		}

		const tmpRawPath = path.join(
			tmpdir(),
			`sitecue-og-raw-${Date.now().toString(36)}.png`,
		);

		try {
			await captureWithHeadlessBrowser(browserBin, tmpRawPath);
			await finalizeImage(tmpRawPath, true);
		} catch (error) {
			const message = error instanceof Error ? error.message : String(error);
			console.error(message);
			printManualFallbackGuide();
			process.exit(1);
		} finally {
			await rm(tmpRawPath, { force: true });
		}
	}

	const outputMeta = await sharp(OUTPUT_PATH).metadata();
	const outputStat = await stat(OUTPUT_PATH);
	const sizeKb = (outputStat.size / 1024).toFixed(1);

	if (
		outputMeta.width !== TARGET_SIZE.width ||
		outputMeta.height !== TARGET_SIZE.height
	) {
		throw new Error(
			`Unexpected output dimensions: ${String(outputMeta.width)}x${String(outputMeta.height)}`,
		);
	}

	console.log(
		`Generated ${OUTPUT_PATH} (${String(outputMeta.width)}x${String(outputMeta.height)}, ${sizeKb} KB)`,
	);
}

await main();
