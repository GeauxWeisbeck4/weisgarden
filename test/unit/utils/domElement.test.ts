// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import { elementHasClass, rootInDarkMode, toggleClass } from "@/utils/domElement";

describe("domElement helpers", () => {
	afterEach(() => {
		document.documentElement.removeAttribute("data-theme");
	});

	it("toggleClass adds then removes a class", () => {
		const el = document.createElement("div");
		toggleClass(el, "open");
		expect(el.classList.contains("open")).toBe(true);
		toggleClass(el, "open");
		expect(el.classList.contains("open")).toBe(false);
	});

	it("elementHasClass reports class membership", () => {
		const el = document.createElement("div");
		el.className = "a b";
		expect(elementHasClass(el, "b")).toBe(true);
		expect(elementHasClass(el, "c")).toBe(false);
	});

	it("rootInDarkMode reads data-theme on <html>", () => {
		expect(rootInDarkMode()).toBe(false);
		document.documentElement.setAttribute("data-theme", "dark");
		expect(rootInDarkMode()).toBe(true);
		document.documentElement.setAttribute("data-theme", "light");
		expect(rootInDarkMode()).toBe(false);
	});
});
