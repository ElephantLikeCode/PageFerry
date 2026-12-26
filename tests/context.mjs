import {prepare,resolve} from "../_build/js/release/build/bridge/bridge.js";
const fold=s=>s.normalize("NFKC").toLowerCase().replace(/\s/g,"");
import assert from "node:assert/strict";
const fixed = [
 ["Collectors may return ","Collectors may not return ","a defective device"," within the original warranty period."," within the original warranty period."],
 ["Please carry your own ","Please carry your own ","portable battery"," if the trip is over 5 hours."," if the trip is over 15 hours."],
 ["包装损坏的产品支持","包装损坏的产品不支持","申请退款","，请在原订单发起。","，请在原订单发起。"],
 ["工作日凭借","工作日凭借","身份证原件","可领取免费票。","不可领取免费票。"],
 ["退回物品前需要提交","退回物品前需要提交","样品到仓库","，费用为每千克35元。","，费用为每千克350元。"],
 ["The station accepts ","The station accepts ","an express parcel"," weighing up to 10 kg."," weighing up to 10 g."],
 ["","Only ","Regular customers"," are eligible for the discount."," are eligible for the discount."],
 ["Anyone can ","Anyone can ","delete a recording"," before the confirmation."," after the confirmation."],
 ["保留证明。取件需要","保留证明。取件需要","身份证明","。下一步查看 2。","。下一步查看 3。"]
];
for(const [i,[a,b,q,c,d]] of fixed.entries()) {
 function book(l,r){
  let s="",lines=[];
  for(const row of ["Customer Service Desk",l+q+r, "For advice, consult the membership guide."]) {lines.push(s.length);s+=fold(row)}
  return prepare(JSON.stringify({pages:[{text:s,lines}]}));
 }
 const first=fold("Customer Service Desk"+a).length;
 const x=JSON.parse(resolve(book(a,c),book(b,d),0,first,first+fold(q).length));
 assert.equal(x.status==="same",i===8,JSON.stringify({q,x}));
 if(i<8)assert.ok(x.choices.length,q);
}
console.log("Eight same-phrase policy changes require review. Next-sentence edit left unchanged.");
