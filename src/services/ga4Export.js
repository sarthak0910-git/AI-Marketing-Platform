const fields = {
  totalUsers:"Users",sessions:"Sessions",screenPageViews:"Views",bounceRate:"Bounce rate",
  keyEvents:"Key events",ecommercePurchases:"Purchases",purchaseRevenue:"Purchase revenue"
};
export const groups = [
  ["channels","Traffic sources","sessions"],["devices","Device analytics","sessions"],
  ["pages","Top pages","screenPageViews"],["countries","Countries","sessions"],["cities","Cities","sessions"]
];

export function format(metric,value,currency) {
  if(value==null) return "Unavailable";
  if(metric==="bounceRate") return (100*value).toFixed(1)+"%";
  return (metric==="purchaseRevenue" && currency ? currency+" " : "")+value.toLocaleString("en-IN",{maximumFractionDigits:2});
}

export function reportRows(report,property,advice) {
  const {range,summary,currency,zone,daily}=report;
  const rows=[
    ["Ignite AI | GA4",property],[range.startDate,range.endDate,zone || "Property time"],
    ["Currency",currency || "Unavailable"]
  ];
  if(report.limited) rows.push(["Google reports possible thresholding, sampling or grouped results."]);
  if(!summary) return [...rows,["Waiting for data"]];
  rows.push(["Overview","Value"]);
  for(const [key,label] of Object.entries(fields))
    rows.push([label,key==="bounceRate"?format(key,summary[key]):summary[key]??"Unavailable"]);
  rows.push(["Date","Users","Sessions","Views"]);
  for(const r of daily) rows.push([r.label,r.totalUsers,r.sessions,r.screenPageViews]);
  for(const [key,title,metric] of groups){
    rows.push([title+" (top 10)",fields[metric]]);
    if(!report[key].length) rows.push(["No data returned"]);
    for(const r of report[key]) rows.push([r.label,r[metric]]);
  }
  if(advice) rows.push(["AI recommendations"],[advice]);
  return rows;
}

export function csv(rows){
  return rows.map(row=>row.map(value=>{
    const text=String(value??"Unavailable").replace(/[\r\n\t]/g," ");
    const safe=typeof value==="string" && /^\s*[=+@-]/.test(text)?"'"+text:text;
    return '"'+safe.replaceAll('"','""')+'"';
  }).join(",")).join("\r\n");
}

export async function pdf(rows,scope) {
  const {jsPDF}=await import("jspdf");
  const doc=new jsPDF();
  let y=20;
  function header(){
    doc.setFillColor(35,31,73).rect(0,0,210,15,"F");
    doc.setTextColor(255).setFontSize(12).text(scope==="Platform"?"IGNITE AI    /    PLATFORM":"IGNITE AI    /    WEBSITE ANALYTICS",12,10);
    doc.setTextColor(35).setFontSize(10);
    y=24;
  }
  header();
  for(const row of rows){
    const lines=doc.splitTextToSize(row.map(v=>v??"Unavailable").join("    |    "),185);
    for(const line of lines){
      if(y>284){doc.addPage();header();}
      doc.text(line,12,y);
      y+=5;
    }
    y+=2;
  }
  return doc;
}

export async function download(type,rows,scope="GA4"){
  const filename="Ignite-"+scope+"-"+rows[1][0]+"-"+rows[1][1];
  if(type==="pdf") return (await pdf(rows,scope)).save(filename+".pdf");
  const link=document.createElement("a");
  link.href=URL.createObjectURL(new Blob(["\uFEFF",csv(rows)],{type:"text/csv;charset=utf-8"}));
  link.download=filename+".csv";
  link.click();
  setTimeout(()=>URL.revokeObjectURL(link.href),1000);
}
