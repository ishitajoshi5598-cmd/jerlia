import { describe, expect, it } from "vitest";
import {
  parseRawPhoto,
  parseRingFolder,
  parseShapeFolder,
  rawPhotoAltText,
  sortRawPhotos,
} from "../lib/rawRingParsing";

describe("raw ring folder and photo parsing", () => {
  it("parses shape folder names with spaces and parentheses", () => {
    expect(parseShapeFolder("Elongated Cushion")).toMatchObject({
      shape: "ELONGATED_CUSHION",
      slug: "elongated-cushion",
    });
    expect(parseShapeFolder("Elongated Hexagon").shape).toBe("ELONGATED_HEXAGON");
    expect(parseShapeFolder("Toi et Moi (Pear + Emerald)")).toMatchObject({
      shape: "TOI_ET_MOI",
      label: "Toi et Moi",
      slug: "toi-et-moi",
    });
    expect(() => parseShapeFolder("Hearts")).toThrow(/Unknown raw ring shape folder/);
  });

  it("builds product name and slug from a ring folder", () => {
    expect(parseRingFolder("Oval", "ring-grace-yellow-gold")).toMatchObject({
      name: "Grace",
      slug: "demo-raw-grace-oval",
      productName: "DEMO – Grace Oval Ring",
    });
    expect(parseRingFolder("Toi et Moi (Pear + Emerald)", "ring-simona-yellow-gold")).toMatchObject({
      name: "Simona",
      slug: "demo-raw-simona-toi-et-moi",
      productName: "DEMO – Simona Toi et Moi Ring",
    });
    expect(() => parseRingFolder("Oval", "ring-grace-white-gold")).toThrow(/Unexpected raw ring folder/);
  });

  it("recognises high set, low set and front/angled markers", () => {
    const highFront = parseRawPhoto("210_2ct_Yellow_98_Ava_-_High_Set_-_2_carat_-_Y_-_FP_00002.jpg");
    const highAngle = parseRawPhoto("214_2ct_Yellow_98_Ava_-_High_Set_-_2_carat_-_Y_-_PP_00003.jpg");
    const lowFront = parseRawPhoto("470_2ct_Yellow_97_Ava_-_Low_Set_-_2_carat_-_Y_-_FP_00002.jpg");
    const shortToken = parseRawPhoto("053_2ct_Yellow_271_Cora_HS_-_2.0ct_-_Y_-_FP_00002.jpg");
    const lowerToken = parseRawPhoto("118_2ct_Yellow_272_Cora_LS_-_2.0ct_-_Y_-_PP_00003.jpg");

    expect(highFront).toMatchObject({ view: "front", setting: "high", settingLabel: "high set", lifestyle: false });
    expect(highAngle.view).toBe("angled");
    expect(lowFront).toMatchObject({ view: "front", setting: "low", settingLabel: "low set" });
    expect(shortToken.setting).toBe("high");
    expect(lowerToken.setting).toBe("low");

    const ring = parseRingFolder("Elongated Cushion", "ring-ava-yellow-gold");
    expect(rawPhotoAltText(ring, highFront)).toBe(
      "Ava elongated cushion ring in yellow gold, front view, high set"
    );
    expect(rawPhotoAltText(ring, lowFront)).toBe(
      "Ava elongated cushion ring in yellow gold, front view, low set"
    );
  });

  it("recognises lifestyle files and gives them plain alt text", () => {
    const front = parseRawPhoto("260_2ct_lifestyle_07_Alexia_Front_fb9d5c6d.jpg");
    const angle = parseRawPhoto("261_2ct_lifestyle_03_Alexia_Angle_60863300.jpg");
    expect(front).toMatchObject({ view: "front", setting: null, lifestyle: true });
    expect(angle).toMatchObject({ view: "angled", setting: null, lifestyle: true });

    const ring = parseRingFolder("Oval", "ring-alexia-yellow-gold");
    expect(rawPhotoAltText(ring, front)).toBe("Alexia oval ring");
    expect(rawPhotoAltText(ring, angle)).toBe("Alexia oval ring");
  });

  it("orders high set front, high set angled, low set front, low set angled", () => {
    const files = [
      "474_2ct_Yellow_404_LUCIELLE_LS_-_2.0ct_-_Y_-_PP_00003.jpg",
      "214_2ct_Yellow_403_LUCIELLE_HS_-_2.0ct_-_Y_-_PP_00003.jpg",
      "470_2ct_Yellow_404_LUCIELLE_LS_-_2.0ct_-_Y_-_FP_00002.jpg",
      "210_2ct_Yellow_403_LUCIELLE_HS_-_2.0ct_-_Y_-_FP_00002.jpg",
    ];
    expect(sortRawPhotos(files.map(parseRawPhoto)).map((photo) => photo.filename)).toEqual([
      "210_2ct_Yellow_403_LUCIELLE_HS_-_2.0ct_-_Y_-_FP_00002.jpg",
      "214_2ct_Yellow_403_LUCIELLE_HS_-_2.0ct_-_Y_-_PP_00003.jpg",
      "470_2ct_Yellow_404_LUCIELLE_LS_-_2.0ct_-_Y_-_FP_00002.jpg",
      "474_2ct_Yellow_404_LUCIELLE_LS_-_2.0ct_-_Y_-_PP_00003.jpg",
    ]);
  });

  it("handles a missing front view without dropping the angled photo", () => {
    const files = [
      "119_2ct_Yellow_240_KAI_LOW_SET_-_2.0ct_-_Y_-_PP_00003.jpg",
      "054_2ct_Yellow_241_KAI_-_2.0ct_-_Y_-_PP_00003.jpg",
      "053_2ct_Yellow_241_KAI_-_2.0ct_-_Y_-_FP_00002.jpg",
    ];
    const ordered = sortRawPhotos(files.map(parseRawPhoto));
    expect(ordered.map((photo) => photo.filename)).toEqual([
      "053_2ct_Yellow_241_KAI_-_2.0ct_-_Y_-_FP_00002.jpg",
      "054_2ct_Yellow_241_KAI_-_2.0ct_-_Y_-_PP_00003.jpg",
      "119_2ct_Yellow_240_KAI_LOW_SET_-_2.0ct_-_Y_-_PP_00003.jpg",
    ]);
    expect(ordered[2].view).toBe("angled");
    expect(ordered[2].settingLabel).toBe("low set");

    const onlyAngled = sortRawPhotos([parseRawPhoto(files[0])]);
    expect(onlyAngled).toHaveLength(1);
    expect(onlyAngled[0].view).toBe("angled");
  });
});
