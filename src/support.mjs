const plans={enrollment:['교육 목표 확인','수업 체험 및 후속 상담'],parent:['관찰 사실과 보호자 의견 구분','공동 목표와 확인 일정 합의'],renewal:['수련 만족도와 불편 사항 확인','선택권을 존중하며 개선안 논의'],wellbeing:['자발적인 대화 제안','감정 경청 및 필요한 지원 확인'],athlete:['선수의 목표와 컨디션 확인','부담 없는 경기 준비 루틴 협의']};
export function supportPlan(input){
 if(!input||!Object.hasOwn(plans,input.category)||!['unknown','none','concern','immediate'].includes(input.safety))throw new TypeError('Invalid input');
 if(input.safety==='immediate')return {priority:'urgent',actions:['즉각적인 안전 확보','응급기관 112 또는 119 및 책임 있는 성인에게 도움 요청'],review:true,externalAI:false};
 if(input.safety==='concern')return {priority:'professional',actions:['책임 있는 지도자에게 즉시 검토 요청','필요시 적절한 전문기관 연계'],review:true,externalAI:false};
 if(input.safety==='unknown')return {priority:'clarify',actions:['안전 관련 사실을 지도자가 확인'],review:true,externalAI:false};
 if(input.voluntary!==true)return {priority:'respect',actions:['상담 참여 선택권 존중'],review:true,externalAI:false};
 return {priority:'routine',actions:[...plans[input.category]],review:true,externalAI:false};
}
