/** Sanity checks for the hand-edited data behind the About and Support pages */
import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { experience, profile, projects, skills, socialLinks } from "@/data/profile";
import { contactFormAction, creatorPlatforms, currency, newsletter } from "@/data/support";

const isHttpUrl = (s: string) => /^https?:$/.test(new URL(s).protocol);

/** `logos/github` must be src/icons/logos/github.svg; `mdi:x` comes from @iconify-json/mdi */
function iconExists(icon: string) {
	if (icon.startsWith("mdi:")) return true;
	return fs.existsSync(path.resolve("src/icons", `${icon}.svg`));
}

describe("profile", () => {
	it("points at an image that exists in public/", () => {
		expect(fs.existsSync(path.resolve("public", profile.image.replace(/^\//, "")))).toBe(true);
		expect(profile.imageAlt).toBeTruthy();
	});

	it.each(socialLinks.map((l) => [l.name, l]))(
		"social link %s has a valid url and icon",
		(_, l) => {
			expect(isHttpUrl(l.url)).toBe(true);
			expect(iconExists(l.icon)).toBe(true);
		},
	);

	it.each(skills.map((s) => [s.name, s]))("skill %s has a 0-100 level and an icon", (_, s) => {
		expect(s.level).toBeGreaterThanOrEqual(0);
		expect(s.level).toBeLessThanOrEqual(100);
		expect(iconExists(s.icon)).toBe(true);
		if (s.color) expect(s.color).toMatch(/^#[0-9a-f]{3,8}$/i);
	});

	it("experience entries are filled in", () => {
		for (const e of experience) {
			expect(e.role && e.company && e.period && e.summary).toBeTruthy();
			if (e.url) expect(isHttpUrl(e.url)).toBe(true);
		}
	});

	it.each(projects.map((p) => [p.name, p]))("project %s has valid links", (_, p) => {
		expect(isHttpUrl(p.url)).toBe(true);
		if (p.homepage) expect(isHttpUrl(p.homepage)).toBe(true);
		expect(p.stars).toBeGreaterThanOrEqual(0);
	});
});

describe("support", () => {
	it("uses a valid currency code", () => {
		expect(() => new Intl.NumberFormat("en-US", { style: "currency", currency })).not.toThrow();
	});

	it.each(creatorPlatforms.map((p) => [p.name, p]))("platform %s is well formed", (_, p) => {
		expect(isHttpUrl(p.url)).toBe(true);
		expect(iconExists(p.icon)).toBe(true);
		expect(p.color).toMatch(/^#[0-9a-f]{3,8}$/i);
		expect(p.earned).toBeGreaterThanOrEqual(0);
	});

	it("has a valid newsletter url and an https form endpoint when one is set", () => {
		expect(isHttpUrl(newsletter.url)).toBe(true);
		if (contactFormAction) expect(new URL(contactFormAction).protocol).toBe("https:");
	});
});

describe("BUILD_ID", () => {
	it("is a base-36 timestamp", async () => {
		const { BUILD_ID } = await import("@/utils/build");
		expect(BUILD_ID).toMatch(/^[0-9a-z]+$/);
		expect(Math.abs(Number.parseInt(BUILD_ID, 36) - Date.now())).toBeLessThan(60_000);
	});
});
