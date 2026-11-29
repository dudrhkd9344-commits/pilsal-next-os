import {test} from 'node:test';
import assert from 'node:assert/strict';
import {reportPreview} from '../src/report-preview.mjs';
const draft={status:'draft',requiresCoachReview:true,metrics:{before:{mastered:1,total:4},after:{mastered:3,total:4}},summary:'성장 기록',observations:[],goals:[]};
test('draft watermark and independently calculated percentages',()=>{const html=reportPreview(draft);assert.match(html,/학부모 전달 금지/);assert.match(html,/aria-valuenow="25"/);assert.match(html,/aria-valuenow="75"/);assert.match(html,/size:A4/);});
test('escape injected markup in all text fields',()=>{const payload='<script>alert(1)</script>';const html=reportPreview({...draft,summary:payload,observations:[{text:payload}],goals:[{text:payload}]});assert.ok(!html.includes(payload));assert.equal(html.split('&lt;script&gt;').length-1,3);});
test('invalid metrics and status rejected',()=>{assert.throws(()=>reportPreview({...draft,status:'approved'}));assert.throws(()=>reportPreview({...draft,metrics:{...draft.metrics,after:{mastered:5,total:4}}}));});

test('print-compatible mastery bars at boundaries',()=>{for(const n of [0,1,50,99,100]){const html=reportPreview({...draft,metrics:{before:{mastered:n,total:100},after:{mastered:0,total:0}}});assert.ok(html.includes('aria-valuenow="'+n+'"'));assert.ok(html.includes('style="width:'+n+'%"'));assert.ok(html.includes('style="width:0%"'));assert.ok(!html.includes('<progress'));}});
