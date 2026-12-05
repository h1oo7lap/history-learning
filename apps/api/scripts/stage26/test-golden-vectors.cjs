// Stable fixture regression tests for the Stage 26C PROPOSAL, not production approval.
'use strict';
const assert=require('node:assert/strict');
const {hash}=require('./canonical-hash.cjs');
const base={title:'Lịch sử',summary:null,content:'Nội dung',contentJson:{blocks:[{type:'text',text:'abc'}],meta:{z:1,a:2}},thumbnail:null,difficulty:'EASY',estimatedTime:10};
const cases=[
 ['baseline',base,'f60bf60614f32f7bd747184ff052cf107c44ebdde1863aa36e6a0741d0dbacb8'],
 ['legacy HTML',{...base,contentJson:null},'3fd746ef5ec80e80dd78e38a176c608f36a8f0965db326a36148e7828bd8dd70'],
 ['empty summary',{...base,summary:''},'bab587af9917a3ca71c2f6c90efec7321dde0025553dad6e97265a2bf77fb5c0'],
 ['changed array order',{...base,contentJson:{blocks:[{text:'second',type:'text'},{text:'first',type:'text'}]}},'ad2d3719fdc3dc934c43e5159e00222c02a3198083ac2810fc694c51ebd3b1bb'],
];
for(const [name,payload,expected] of cases){assert.equal(hash(payload),expected,name+' hash mismatch')}
console.log('PASS: Stage 26D golden vectors ('+cases.length+'), proposal only.');
