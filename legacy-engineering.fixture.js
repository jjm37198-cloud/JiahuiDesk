function seedDB(){
  const d=blankDB();
  const P=(name,code,type,parentId,status,manager,budget)=>({id:uid(),name,code,type,parentId,status,manager,budget,startDate:'2025-03-01',endDate:'2026-12-31',location:'厂区',description:''});
  const p1=P('电解铝一期项目','DJL-01','主体工程','','在建','张建国',350000000000);
  const p2=P('电解铝二期项目','DJL-02','主体工程','','前期筹备','李国强',400000000000);
  const p3=P('输变电一期项目','SB-01','主体工程','','在建','王志远',85000000000);
  const p4=P('输变电二期项目','SB-02','主体工程','','前期筹备','陈立新',90000000000);
  const p5=P('一期厂区道路及管网工程','DJL-01-X01','零星工程',p1.id,'在建','刘伟',2250000000);
  const p6=P('一期原料堆场封闭改造','DJL-01-X02','零星工程',p1.id,'竣工验收','赵敏',1200000000);
  const p7=P('二期办公楼及生活区装修','DJL-02-X01','零星工程',p2.id,'在建','孙浩',1562500000);
  const p8=P('全厂设备日常检修维护','RC-001','日常项目','','在建','周师傅',525000000);
  const p9=P('年度安全环保整改项目','RC-002','日常项目','','在建','吴洁',850000000);
  d.projects=[p1,p2,p3,p4,p5,p6,p7,p8,p9];

  const S=(name,code,type,contact,phone)=>({id:uid(),name,code,type,contact,phone,address:'',bankAccount:'',note:''});
  const s1=S('中建XX建设集团有限公司','SUP-001','施工','王经理','138****1020');
  const s2=S(' XX铝业设备制造有限公司','SUP-002','设备','李总','139****3388');
  const s3=S('XX金属材料有限公司','SUP-003','材料','陈经理','137****6655');
  const s4=S('XX国际货运代理有限公司','SUP-004','运输','赵经理','136****7788');
  const s5=S('XX工程设计研究院','SUP-005','设计','周工','135****2211');
  d.suppliers=[s1,s2,s3,s4,s5];

  // 合同金额按合同币种记录；amountAOA 按合同汇率折算为宽扎
  const C=(name,no,pid,sid,type,cur,amount,rate,signDate,status)=>{
    const fx=fxRateOf(cur,rate);
    return {id:uid(),name,contractNo:no,projectId:pid,supplierId:sid,type,currency:cur,amount,fxRate:fx,
      amountAOA:fxRounded(amount,fx)/100,signDate,status,note:''};
  };
  const c1=C('电解铝一期主体施工合同','HT-2025-001',p1.id,s1.id,'施工合同','CNY',1680000000,125,'2025-03-10','履行中');
  const c2=C('电解铝一期电解槽设备采购合同','HT-2025-002',p1.id,s2.id,'采购合同','USD',105000000,900,'2025-04-18','履行中');
  const c3=C('氧化铝原料年度采购协议','HT-2025-003',p1.id,s3.id,'采购合同','CNY',230000000,125,'2025-06-01','履行中');
  const c4=C('进口设备运输及报关合同','HT-2025-004',p1.id,s4.id,'运输合同','USD',480000,900,'2025-07-12','履行中');
  const c5=C('二期工程设计合同','HT-2026-005',p2.id,s5.id,'设计合同','CNY',36000000,125,'2026-01-15','履行中');
  const c6=C('输变电一期施工总承包合同','HT-2025-006',p3.id,s1.id,'施工合同','CNY',520000000,125,'2025-05-08','履行中');
  d.contracts=[c1,c2,c3,c4,c5,c6];

  const D=(title,cat,pid,docNo,docDate,party,amount,note)=>({id:uid(),title,category:cat,projectId:pid,docNo,docDate,party,amount,note,fileData:null});
  d.documents=[
    D('一期项目立项批复文件','立项资料',p1.id,'LJ-2025-001','2025-02-10','市发改委',0,'含项目备案表与能评批复'),
    D('可行性研究报告','立项资料',p1.id,'LJ-2025-002','2025-02-20','XX工程设计研究院',0,''),
    D('一期项目总进度计划表','工程进度表',p1.id,'JD-2025-001','2025-03-05','项目部',0,'按季度更新'),
    D('一期工程进度款支付情况表','支付情况表',p1.id,'ZF-2026-003','2026-09-30','财务部',1260000000,''),
    D('电解槽设备到货验收单','完工报告',p1.id,'WG-2026-011','2026-08-22','XX铝业设备制造有限公司',0,''),
    D('一期竣工决算报告（初稿）','竣工决算资料',p1.id,'JS-2026-001','2026-11-15','财务部',0,'待审计'),
    D('原料堆场封闭改造竣工验收照片','验收照片',p6.id,'ZP-2026-002','2026-10-18','项目部',0,'共36张现场照片'),
    D('输变电一期土地平整验收照片','验收照片',p3.id,'ZP-2026-005','2026-07-06','项目部',0,''),
    D('一期供应商资质汇总表','供应商资料',p1.id,'GYS-2025-001','2025-05-01','采购部',0,''),
    D('全厂设备检修年度计划','其他资料',p8.id,'RC-2026-001','2026-01-10','设备部',0,'')
  ];

  const G=(pid,stage,task,ps,pe,as,ae,pa,ap,bp,owner,status,note,cur,rate,bcur,brate)=>{
    const c=cur||'CNY',r=fxRateOf(c,rate),bc=bcur||'AOA',br=fxRateOf(bc,brate);
    const aa=Math.round(pa*ap/100),ba=Math.round(pa*r*bp/100);
    const mo=monthOf(ae||pe)||today().slice(0,7);
    return {id:uid(),projectId:pid,month:mo,amountMode:'截至本月累计',stage,taskName:task,
      planStart:ps,planEnd:pe,actualStart:as,actualEnd:ae,
      currency:c,fxRate:r,planAmount:pa,actualAmount:aa,
      planAmountAOA:Finance.progressLine({amount:pa,currency:c,fxRate:r}).aoa,actualAmountAOA:Finance.progressLine({amount:aa,currency:c,fxRate:r}).aoa,
      bookCurrency:bc,bookFxRate:br,bookAmount:ba,bookAmountAOA:Finance.progressLine({amount:ba,currency:bc,fxRate:br}).aoa,
      planPercent:100,actualPercent:ap,bookPercent:bp,
      confirmStatus:'已确认',confirmDate:ae||pe||'',confirmBy:'项目部',owner,status,note};
  };
  d.progress=[
    G(p1.id,'土建工程','电解车间基础施工','2025-03-01','2025-09-30','2025-03-05','2025-10-12',520000000,100,100,'刘伟','已完成','实际较计划延后12天','CNY',125,'AOA',1),
    G(p1.id,'设备采购','电解槽设备制造与到货','2025-06-01','2026-06-30','2025-06-10','2026-07-20',5000000,100,95,'李国强','已完成','美元合同，账面按宽扎确认','USD',920,'AOA',1),
    G(p1.id,'安装工程','电解槽安装调试','2026-07-01','2026-11-30','2026-07-25','',180000000,72,58,'张建国','进行中','账面确认滞后于形象进度','CNY',125,'AOA',1),
    G(p1.id,'配套工程','厂区供电与管网','2026-04-01','2026-10-31','2026-04-10','',90000000,88,80,'王志远','进行中','','CNY',125,'AOA',1),
    G(p2.id,'前期手续','环评与能评批复','2026-01-01','2026-06-30','2026-01-15','',2800000,65,40,'李国强','进行中','','CNY',125,'AOA',1),
    G(p3.id,'土建工程','变电站主体施工','2025-05-15','2026-08-31','2025-06-01','',320000000,82,75,'陈立新','进行中','','CNY',125,'AOA',1),
    G(p3.id,'设备安装','主变压器安装','2026-06-01','2026-10-31','2026-06-20','',3000000,55,45,'王志远','进行中','进口设备美元进度，账面宽扎','USD',915,'AOA',1),
    G(p5.id,'市政工程','厂区道路及雨污管网','2026-03-01','2026-09-30','2026-03-08','',18000000,93,88,'刘伟','进行中','','CNY',125,'AOA',1),
    G(p6.id,'改造工程','原料堆场封闭','2025-11-01','2026-05-31','2025-11-10','2026-06-15',11200000,100,100,'赵敏','已完成','','AOA',1,'AOA',1),
    G(p8.id,'日常维护','第三季度设备检修','2026-07-01','2026-09-30','2026-07-01','2026-09-28',4200000,100,100,'周师傅','已完成','','CNY',125,'AOA',1)
  ];

  // 付款：原币金额 + 即期汇率 + 折算宽扎；合同约定汇率用于计算汇兑损益
  const Y=(pid,payee,sid,cid,type,cur,amt,rate,contractRate,date,status,invStatus,invCur,invAmt,invDate,invNo,note)=>{
    const fx=fxRateOf(cur,rate),cr=fxRateOf(cur,contractRate);
    return {id:uid(),projectId:pid,payee,supplierId:sid,contractId:cid,payType:type,currency:cur,amount:amt,fxRate:fx,
      amountAOA:fxRounded(amt,fx)/100,contractRate:cr,fxGainLoss:Finance.exchange(amt,fx,cr),
      bookAmount:fxRounded(amt,fx)/100,payDate:date,status,invoiceStatus:invStatus,invoiceCurrency:invCur,
      invoiceAmount:invAmt,invoiceDate:invDate,invoiceNo:invNo,note};
  };
  d.payments=[
    Y(p1.id,s1.name,s1.id,c1.id,'工程进度款','CNY',420000000,125,125,'2025-12-20','已付清','已开票','CNY',420000000,'2025-12-25','INV-2025-001',''),
    Y(p1.id,s1.name,s1.id,c1.id,'工程进度款','CNY',380000000,128,125,'2026-06-30','已付清','已开票','CNY',380000000,'2026-07-05','INV-2026-012','即期汇率高于合同汇率，产生汇兑损失'),
    Y(p1.id,s2.name,s2.id,c2.id,'设备款','USD',40000000,920,900,'2026-03-15','已付清','已开票','USD',40000000,'2026-03-20','INV-2026-003','合同约定按即期汇率折算宽扎支付'),
    Y(p1.id,s2.name,s2.id,c2.id,'设备款','USD',30000000,915,900,'2026-09-10','已付清','已开票','USD',30000000,'2026-09-15','INV-2026-009',''),
    Y(p1.id,s3.name,s3.id,c3.id,'材料款','CNY',86000000,125,125,'2026-08-20','已付清','部分开票','CNY',60000000,'2026-08-25','INV-2026-007','余款待开票'),
    Y(p1.id,s4.name,s4.id,c4.id,'运费关税','USD',480000,922,900,'2026-10-08','部分付款','已开票','USD',480000,'2026-10-12','INV-2026-010','尾款待结算'),
    Y(p3.id,s1.name,s1.id,c6.id,'工程进度款','CNY',180000000,125,125,'2026-05-18','已付清','已开票','CNY',180000000,'2026-05-22','INV-2026-004',''),
    Y(p3.id,s1.name,s1.id,c6.id,'工程进度款','CNY',120000000,127,125,'2026-11-22','部分付款','未开票','','','','','尚未开票'),
    Y(p5.id,'XX临时劳务施工队','', '', '工程进度款','CNY',1200000,125,125,'2026-11-05','部分付款','未开票','','','','','手工录入，收款方尚未匹配供应商档案')
  ];
  // 供应商应付确认：按原币记录；未确认应付的付款将按账龄提示预付风险
  const V=(pid,sid,cid,cur,amt,date,note)=>({id:uid(),projectId:pid,supplierId:sid,contractId:cid,
    currency:cur,amount:amt,confirmDate:date,dueDate:'',note});
  d.payables=[
    V(p1.id,s1.id,c1.id,'CNY',300000000,'2026-06-30','按施工进度累计确认应付（示例低于付款以演示超付提示）'),
    V(p1.id,s2.id,c2.id,'USD',70000000,'2026-09-30','电解槽设备到货累计应付确认')
  ];

  // 在建工程以宽扎确认；外币来源需记录汇率并折算
  const I=(pid,cat,desc,cur,amt,rate,date,alloc)=>{
    const fx=fxRateOf(cur,rate);
    return {id:uid(),projectId:pid,category:cat,description:desc,currency:cur,amount:amt,fxRate:fx,
      amountAOA:fxRounded(amt,fx)/100,occDate:date,allocationProjectIds:alloc||[],note:''};
  };
  const K=(pid,cat,desc,aoa,date,alloc)=>I(pid,cat,desc,'AOA',aoa,1,date,alloc);
  d.cip=[
    K(p1.id,'施工部分','电解车间主体土建',65000000000,'2026-09-30'),
    K(p1.id,'施工部分','电解槽安装工程',22500000000,'2026-11-20'),
    K(p1.id,'材料采购部分','氧化铝及辅料',28750000000,'2026-10-15'),
    K(p1.id,'材料采购部分','电解槽设备及备件',94500000000,'2026-08-30'),
    I(p1.id,'运费关税部分','进口设备海运费及关税','USD',480000,922,'2026-10-08'),
    K(p1.id,'基建设计类(分摊)','厂区总体设计费分摊',2000000000,'2026-06-30',[p1.id,p2.id,p3.id,p4.id]),
    K(p1.id,'自有资产累计折旧','在建期间自有设备折旧',1562500000,'2026-11-30'),
    K(p1.id,'自有资产累计摊销','土地使用权摊销',850000000,'2026-11-30'),
    K(p1.id,'自有原材料领用','自有铝锭及辅料领用',4250000000,'2026-10-31'),
    K(p1.id,'港杂费','进口设备港杂及报关费',1075000000,'2026-10-08'),
    K(p1.id,'消防许可费','消防设计审核及许可',150000000,'2026-05-20'),
    K(p1.id,'环评费','环境影响评价及验收',350000000,'2026-04-18'),
    K(p3.id,'施工部分','变电站主体工程',40000000000,'2026-11-30'),
    K(p3.id,'材料采购部分','主变及配套设备',18750000000,'2026-10-20'),
    K(p6.id,'施工部分','堆场封闭棚转固成本',1400000000,'2026-06-19'),
    K(p5.id,'施工部分','厂区道路及管网',2250000000,'2026-09-30')
  ];

  const T=(from,card,name,date,amt,months,comp)=>({id:uid(),fromProjectIds:from,cardNo:card,assetName:name,transferDate:date,amount:amt,depreciationMonths:months,composition:comp,note:''});
  d.transfers=[
    T([p6.id],'FA-2026-0101','原料堆场封闭棚','2026-06-20',1400000000,240,'土建结构+钢结构+膜结构（宽扎）'),
    T([p1.id],'FA-2026-0201','电解车间厂房','2026-11-30',58500000000,360,'土建工程+安装工程分摊（宽扎）'),
    T([p1.id],'FA-2026-0202','电解槽生产线','2026-11-30',94500000000,240,'设备采购+安装调试（宽扎）'),
    T([p3.id],'FA-2026-0301','220kV主变压器','2026-10-15',17250000000,240,'设备采购+运输+安装（宽扎）')
  ];

  const A=(card,name,src,ov,date,months,rr,acc,status)=>({id:uid(),cardNo:card,assetName:name,sourceProjectIds:src,originalValue:ov,transferDate:date,depreciationMonths:months,residualRate:rr,accumulatedDepreciation:acc,status,note:''});
  d.assets=[
    A('FA-2026-0101','原料堆场封闭棚',[p6.id],1400000000,'2026-06-20',240,5,35000000,'在用'),
    A('FA-2026-0201','电解车间厂房',[p1.id],58500000000,'2026-11-30',360,5,150000000,'在用'),
    A('FA-2026-0202','电解槽生产线',[p1.id],94500000000,'2026-11-30',240,5,237500000,'在用'),
    A('FA-2026-0301','220kV主变压器',[p3.id],17250000000,'2026-10-15',240,5,120000000,'在用')
  ];

  d.assetChanges=[
    {id:uid(),cardNo:'FA-2026-0101',changeType:'原值变更',changeDate:'2026-09-12',beforeValue:1200000000,afterValue:1400000000,beforeMonths:240,afterMonths:240,deltaDepreciation:0,newCardNo:'',reason:'结算金额调增',note:''},
    {id:uid(),cardNo:'FA-2026-0202',changeType:'折旧期限变更',changeDate:'2026-12-01',beforeValue:94500000000,afterValue:94500000000,beforeMonths:240,afterMonths:288,deltaDepreciation:0,newCardNo:'',reason:'按实际使用寿命重新核定',note:''}
  ];

  // 项目与供应商对应关系：优先由合同推导，再加手工关联
  d.projectSuppliers=[];
  d.contracts.forEach(c=>{
    if(!c.projectId||!c.supplierId)return;
    if(d.projectSuppliers.some(x=>x.projectId===c.projectId&&x.supplierId===c.supplierId))return;
    d.projectSuppliers.push({id:uid(),projectId:c.projectId,supplierId:c.supplierId,
      role:ROLE_BY_CONTRACT[c.type]||'服务',scope:c.name,status:'合作中',note:'由合同自动匹配'});
  });
  d.projectSuppliers.push({id:uid(),projectId:p5.id,supplierId:s1.id,role:'施工',scope:'厂区道路及管网施工',status:'合作中',note:'手工关联'});
  d.projectSuppliers.push({id:uid(),projectId:p4.id,supplierId:s5.id,role:'设计',scope:'输变电二期初步设计',status:'潜在',note:'前期洽谈，尚未签订合同'});
  return d;
}
