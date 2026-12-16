import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  ASTU_DEPARTMENTS,
  SECOND_YEAR_FIRST_SEM_SCHOOLS,
  getAcademicSchoolOptions,
  getDepartmentsForAcademicSelection,
  requiresSchoolSelection,
} from "./astuDepartments.ts";

describe("astuDepartments 2nd-year 1st-semester school & department rules", () => {
  it("requires school selection exclusively for 2nd year + 1st semester", () => {
    assert.equal(requiresSchoolSelection("2nd year", "1st semester"), true);
    assert.equal(requiresSchoolSelection("2nd Year", "1st Semester"), true);
    assert.equal(requiresSchoolSelection("2nd year", "2nd semester"), false);
    assert.equal(requiresSchoolSelection("1st year", "1st semester"), false);
    assert.equal(requiresSchoolSelection("3rd year", "1st semester"), false);
    assert.equal(requiresSchoolSelection(null, null), false);
  });

  it("exposes the exact three Engineering Schools only when required", () => {
    assert.deepEqual(getAcademicSchoolOptions("2nd year", "1st semester"), [
      "School of Electrical and Communication Engineering",
      "School of Mechanical, Chemical, and Materials Science and Engineering",
      "School of Civil, Architecture, and Water Resources Management Engineering",
    ]);
    assert.deepEqual(getAcademicSchoolOptions("2nd year", "2nd semester"), []);
    assert.deepEqual(getAcademicSchoolOptions("3rd year", "1st semester"), []);
  });

  it("filters departments strictly by chosen school in 2nd year 1st semester and preserves full catalog otherwise", () => {
    assert.deepEqual(
      getDepartmentsForAcademicSelection("2nd year", "1st semester", null),
      []
    );

    assert.deepEqual(
      getDepartmentsForAcademicSelection(
        "2nd year",
        "1st semester",
        "School of Electrical and Communication Engineering"
      ),
      [
        "Computer Science & Engineering",
        "Electrical Power & Control Engineering",
        "Electronics & Communication Engineering",
      ]
    );

    assert.deepEqual(
      getDepartmentsForAcademicSelection(
        "2nd year",
        "1st semester",
        "School of Mechanical, Chemical, and Materials Science and Engineering"
      ),
      [
        "Mechanical Engineering",
        "Chemical Engineering",
        "Materials Science & Engineering",
      ]
    );

    assert.deepEqual(
      getDepartmentsForAcademicSelection(
        "2nd year",
        "1st semester",
        "School of Civil, Architecture, and Water Resources Management Engineering"
      ),
      [
        "Civil Engineering",
        "Architecture",
        "Water Resources Engineering",
      ]
    );

    assert.equal(SECOND_YEAR_FIRST_SEM_SCHOOLS.length, 3);
    assert.deepEqual(
      getDepartmentsForAcademicSelection("3rd year", "1st semester", null),
      ASTU_DEPARTMENTS
    );
  });
});
