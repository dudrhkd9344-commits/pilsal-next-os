const labels = {
  '수련':'기본기 수련','평가 예정':'기본기 평가 예정','선수팀 훈련':'선수팀 훈련',
  '선수팀 강화합숙':'선수팀 강화합숙','호신술 수업':'호신술 수업'
};

export function scheduleCSV(input) {
  if (typeof input !== 'string' || input.length > 16000) throw Error('가상 일정 CSV는 16KB 이내만 읽을 수 있습니다.');
  const lines = input.replace(/^\uFEFF/,'').trim().split(/\r?\n/);
  if (!/^(날짜,유형|date,type)$/.test(lines[0]) || lines.length < 2 || lines.length > 41) throw Error('날짜,유형 또는 date,type 헤더와 일정 1~40행을 넣어 주세요.');
  return lines.slice(1).map((line,index)=>{
    const columns = line.split(',').map(cell=>cell.trim().replace(/^"([^"]+)"$/,'$1'));
    const [date,type] = columns;
    if (columns.length !== 2 || !/^\d{4}-\d{2}-\d{2}$/.test(date) || new Date(date).toJSON()?.slice(0,10)!==date || !Object.hasOwn(labels,type)) throw Error('CSV '+(index+2)+'행에서 날짜 또는 일정 유형을 확인해 주세요.');
    return {date,type,command:date+' '+labels[type]+' 등록'};
  });
}
