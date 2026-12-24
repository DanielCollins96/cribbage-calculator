const assert = require("node:assert/strict");
const {
  deck,
  cardById,
  singleDiscardWeights,
  pairDiscardWeights,
  pairCribWeightTables,
  cribFillWeight,
  scoreFiveCards,
  averageHand,
  averageCribAsync
} = require("./script.js");

function cards(ids) {
  return ids.map((id) => {
    const card = cardById.get(id);
    assert.ok(card, `Unknown card: ${id}`);
    return card;
  });
}

function remainingFor(dealtCards) {
  const dealtIds = new Set(dealtCards.map((card) => card.id));
  return deck.filter((card) => !dealtIds.has(card.id));
}

function approxEqual(actual, expected, tolerance = 0.005, label = "") {
  assert.ok(
    Math.abs(actual - expected) <= tolerance,
    `${label}: expected ${actual.toFixed(4)} to be within ${tolerance} of ${expected}`
  );
}

async function run() {
  // 1. All weights are strictly positive (every legal fill is included, none dropped).
  for (const table of [singleDiscardWeights.own, singleDiscardWeights.other, pairDiscardWeights.own, pairDiscardWeights.other]) {
    for (let order = 1; order <= 13; order += 1) {
      assert.ok(table[order] > 0, `Weight at order ${order} must be positive`);
    }
  }
  for (const table of [pairCribWeightTables.own, pairCribWeightTables.other]) {
    for (let r1 = 1; r1 <= 13; r1 += 1) {
      for (let r2 = 1; r2 <= 13; r2 += 1) {
        assert.ok(table[r1][r2] > 0, `Pair weight (${r1}, ${r2}) must be positive`);
        assert.equal(table[r1][r2], table[r2][r1], `Pair weight (${r1}, ${r2}) must be symmetric`);
      }
    }
  }

  // Defensive throw holds 5s strongly compared to K and compared to throwing into own crib.
  assert.ok(singleDiscardWeights.other[5] < singleDiscardWeights.own[5]);
  assert.ok(singleDiscardWeights.other[5] < singleDiscardWeights.other[13]);
  assert.ok(pairCribWeightTables.other[7][8] < pairCribWeightTables.own[7][8]);

  // 2. Verify 3-player / 4-player hand averages stay unchanged and crib averages respond to model.
  const dealt3 = cards(["9D", "9S", "JS", "7D", "QC"]);
  const rem3 = remainingFor(dealt3);

  const keepQC = cards(["9D", "9S", "JS", "7D"]);
  const keep7D = cards(["9D", "9S", "JS", "QC"]);
  const keepJS = cards(["9D", "9S", "7D", "QC"]);
  const keep9D = cards(["9S", "JS", "7D", "QC"]);

  approxEqual(averageHand(keepQC, rem3, null), 4.3617, 0.001, "3P keep without QC hand avg");
  approxEqual(averageHand(keep7D, rem3, null), 4.2766, 0.001, "3P keep without 7D hand avg");
  approxEqual(averageHand(keepJS, rem3, null), 3.6170, 0.001, "3P keep without JS hand avg");
  approxEqual(averageHand(keep9D, rem3, null), 2.2340, 0.001, "3P keep without 9D hand avg");

  const alwaysContinue = () => true;
  const crib3OtherQC = await averageCribAsync(cards(["QC"]), rem3, null, alwaysContinue, 3, "other");
  const crib3Other7D = await averageCribAsync(cards(["7D"]), rem3, null, alwaysContinue, 3, "other");
  const crib3MineQC = await averageCribAsync(cards(["QC"]), rem3, null, alwaysContinue, 3, "mine");
  const crib3Mine7D = await averageCribAsync(cards(["7D"]), rem3, null, alwaysContinue, 3, "mine");
  const crib4OtherQC = await averageCribAsync(cards(["QC"]), rem3, null, alwaysContinue, 4, "other");
  const crib4Mine7D = await averageCribAsync(cards(["7D"]), rem3, null, alwaysContinue, 4, "mine");

  // Changed from unweighted random-fill averages (4.40 for QC, 4.89 for 7D).
  assert.ok(Math.abs(crib3OtherQC.cribAvg - 4.40) > 0.05, "3P other QC crib should change from 4.40");
  assert.ok(Math.abs(crib3Other7D.cribAvg - 4.89) > 0.05, "3P other 7D crib should change from 4.89");

  // Ownership changes crib averages (not just the sign of net):
  // For the same discard from you, opponent's crib receives an owner's own discard so averages higher.
  assert.ok(crib3OtherQC.cribAvg > crib3MineQC.cribAvg, "3P QC crib should differ between mine and other");
  assert.ok(crib3Other7D.cribAvg > crib3Mine7D.cribAvg, "3P 7D crib should differ between mine and other");

  // 3-player and 4-player crib averages diverge because 3P has 1 uniform pack card and 4P does not.
  assert.ok(
    Math.abs(crib3OtherQC.cribAvg - crib4OtherQC.cribAvg) > 0.05,
    "3P and 4P crib averages should differ for other crib"
  );
  assert.ok(
    Math.abs(crib3Mine7D.cribAvg - crib4Mine7D.cribAvg) > 0.05,
    "3P and 4P crib averages should differ for mine crib"
  );

  // Starter/cut average must equal the uniform mean across cutScores.
  const meanCut3OtherQC = crib3OtherQC.cutScores.reduce((sum, item) => sum + item.cribAvg, 0) / crib3OtherQC.cutScores.length;
  approxEqual(crib3OtherQC.cribAvg, meanCut3OtherQC, 1e-12, "Overall cribAvg equals uniform starter mean");

  // 3. Verify 2-player hand average unchanged and crib average shifts with ownership.
  const dealt2 = cards(["5H", "5S", "6D", "JC", "QD", "KS"]);
  const rem2 = remainingFor(dealt2);
  approxEqual(averageHand(cards(["5H", "5S", "JC", "QD"]), rem2, null), 12.5435, 0.001, "2P keep without 6D KS hand avg");

  const crib2Other = await averageCribAsync(cards(["6D", "KS"]), rem2, null, alwaysContinue, 2, "other");
  const crib2Mine = await averageCribAsync(cards(["6D", "KS"]), rem2, null, alwaysContinue, 2, "mine");
  assert.ok(Math.abs(crib2Other.cribAvg - 3.32) > 0.05, "2P other 6D KS crib should change from 3.32");
  assert.ok(crib2Other.cribAvg > crib2Mine.cribAvg, "2P other crib (opponent feeds own crib) should exceed mine crib (opponent defends)");

  // 4. Verify fixed starter path matches cribFillWeight direct calculation exactly.
  const fixedCut = cardById.get("5C");
  const cutDeck = rem3.filter((card) => card.id !== fixedCut.id);
  for (const players of [3, 4]) {
    for (const owner of ["mine", "other"]) {
      const fast = await averageCribAsync(cards(["QC"]), cutDeck, fixedCut, alwaysContinue, players, owner);
      let directSum = 0;
      let directWeight = 0;
      for (let i = 0; i < cutDeck.length - 2; i += 1) {
        for (let j = i + 1; j < cutDeck.length - 1; j += 1) {
          for (let k = j + 1; k < cutDeck.length; k += 1) {
            const fill = [cutDeck[i], cutDeck[j], cutDeck[k]];
            const w = cribFillWeight(fill, players, owner);
            directSum += w * scoreFiveCards([cardById.get("QC"), ...fill], fixedCut, true);
            directWeight += w;
          }
        }
      }
      approxEqual(fast.cribAvg, directSum / directWeight, 1e-12, `Fixed starter ${players}P ${owner}`);
    }
  }

  console.log("All cribbage weighted-crib checks passed.");
}

run().catch((error) => {
  console.error(error);
  process.exit(1);
});
