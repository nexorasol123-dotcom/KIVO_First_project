import { expect, it } from "vitest";
import { cardSheet, exportError, newPerson, newProject, size, validProject } from "./model";

it("keeps the exact card dimensions and fits both orientations on A4", () => {
  for (const orientation of ["landscape", "portrait"] as const) {
    const dimensions = size(orientation);
    const sheet = cardSheet(orientation);
    expect(sheet.cellWidth).toBe(dimensions.width);
    expect(sheet.cellHeight).toBe(dimensions.height);
    expect(sheet.cells.length).toBeGreaterThan(1);
    expect(sheet.cells.every(cell => cell.x >= 10 && cell.y >= 10 && cell.x + dimensions.width <= 200 && cell.y + dimensions.height <= 287)).toBe(true);
  }
});
it("validates saved documents, unique ID numbers and batch limits", () => {
  const project = newProject();
  expect(validProject(project)).toBe(true);
  expect(exportError(project)).toContain("organization");
  project.organization = "Test School";
  project.people[0].name = "Cardholder";
  project.people[0].number = "A-1";
  expect(exportError(project)).toBe("");
  project.people.push({ ...newPerson(), name: "Second cardholder", number: "a-1" });
  expect(exportError(project)).toContain("unique");
  project.people[1].number = "A-2";
  project.copies = 101;
  expect(exportError(project)).toContain("200");
  expect(validProject({ ...project, logo: "https://example.com/logo.png" })).toBe(false);
});
