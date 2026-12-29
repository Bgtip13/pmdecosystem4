import assert from "node:assert/strict";
import { parseToko } from "../src/lib/order/toko-parse.ts";

const t = parseToko([["NO", "AREA", "KABUPATEN", "KECAMATAN", "EXISTING", "PELANGGAN"], ["", "", "", "", "NOO", ""], ["1", "SOLO", "Surakarta", "", "EXISTING", "Els Petshop Solo"]]);
assert.deepEqual(t, [{ name: "Els Petshop Solo", area: "SOLO", kabupaten: "Surakarta", kecamatan: "" }]);
assert.throws(() => parseToko([["BRAND", "BARANG"]]), /tidak ditemukan/);
console.log("Tes master toko lolos");
