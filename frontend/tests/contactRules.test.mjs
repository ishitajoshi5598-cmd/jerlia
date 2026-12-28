import assert from "node:assert/strict";
import test from "node:test";
import {
  cityInput,
  cityProblem,
  phoneDigits,
  phoneInput,
  phoneProblem,
  zipInput,
} from "../src/lib/contactRules.ts";

test("a phone number needs exactly 10 digits, with or without +1", () => {
  for (const ok of ["5551234567", "(555) 123-4567", "+1 555 123 4567", "15551234567"]) {
    assert.equal(phoneProblem(ok), null, ok);
    assert.equal(phoneDigits(ok), "5551234567");
  }
  assert.match(phoneProblem(""), /required/);
  assert.match(phoneProblem("abc"), /required/);
  assert.match(phoneProblem("55512345"), /10 digits. You entered 8/);
  assert.match(phoneProblem("+91 98765 43210"), /You entered 12/);
});

test("a city name has letters only, and real US names still pass", () => {
  for (const ok of ["Austin", "New York", "St. Louis", "Coeur d'Alene", "Winston-Salem"]) {
    assert.equal(cityProblem(ok), null, ok);
  }
  assert.match(cityProblem("  "), /required/);
  for (const bad of ["12345", "Austin2", "New@York", "-"]) {
    assert.match(cityProblem(bad), /only have letters/, bad);
  }
});

test("the phone box keeps numbers only and stops at 10", () => {
  assert.equal(phoneInput("555a", "555"), "555");
  assert.equal(phoneInput("(555) 123-4567", ""), "5551234567");
  assert.equal(phoneInput("+1 555 123 4567", ""), "5551234567", "browser autofill");
  assert.equal(phoneInput("55512345678", "5551234567"), "5551234567");
  assert.match(phoneProblem(phoneInput("+91 98765 43210", "")), /You entered 12/);
});

test("the city box never shows a number", () => {
  assert.equal(cityInput("Aus7tin1"), "Austin");
  assert.equal(cityInput("St. Louis"), "St. Louis");
  assert.equal(cityInput("Coeur d'Alene@#"), "Coeur d'Alene");
});

test("the ZIP box keeps numbers only and adds the dash itself", () => {
  assert.equal(zipInput("78a7b01"), "78701");
  assert.equal(zipInput("787011234"), "78701-1234");
  assert.equal(zipInput("78701-"), "78701");
  assert.equal(zipInput("78701-12345"), "78701-1234");
});
