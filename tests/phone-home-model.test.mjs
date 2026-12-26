import test from "node:test";
import assert from "node:assert/strict";
import {matchesHomeSearch,roomSupplyLabel} from "../src/phone-home-model.ts";
test("home controls match multi-word queries across room labels and live breaker status",()=>{
  assert.equal(matchesHomeSearch("   STUDIO supply  ","Studio · Room lighting","No supply"),true);
  assert.equal(matchesHomeSearch("garden no supply","Garden lights","On"),false);
  assert.equal(matchesHomeSearch("","Bedroom"),true);
});
test("supply label distinguishes a switched-off upstream breaker from a downstream load without supply",()=>{
  assert.equal(roomSupplyLabel("Studio strips","No supply",{title:"Studio",status:"Off"}),"Studio strips: No supply · Studio: Off");
  assert.equal(roomSupplyLabel("Main supply","On"),"Main supply: On");
});

test("current room labels distinguish the hall from studio and electrical rooms",async()=>{
  const {roomLocationLabel}=await import("../src/phone-home-model.ts");
  assert.equal(roomLocationLabel("auditorium","studio"),"B · AV control room");
  assert.equal(roomLocationLabel("auditorium","powerRoom"),"B · Electrical room");
  assert.equal(roomLocationLabel("speaker-gallery","auditorium"),"B · Speaker gallery");
});
