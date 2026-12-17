export const SHOP_CONDITIONS=['ახალი','მეორადი'];
export const OFFER_CONDITIONS=['ახალი','მეორადი — ახალივით','მეორადი — კარგ მდგომარეობაში','მეორადი — შეზღუდული რესურსით'];
export const conditionGroup=value=>value==='ახალი'?'ახალი':value==='მეორადი'||OFFER_CONDITIONS.slice(1).includes(value)?'მეორადი':'';
export const shopConditions=shop=>Array.isArray(shop?.partConditions)?shop.partConditions:SHOP_CONDITIONS;
export function validateShopConditions(values){if(!Array.isArray(values)||!values.length||values.some(v=>!SHOP_CONDITIONS.includes(v)))throw Error('მონიშნე ახალი ან მეორადი ნაწილები');return [...new Set(values)]}
export const acceptsCondition=(shop,request)=>request.condition==='ნებისმიერი'||!request.condition||shopConditions(shop).includes(request.condition);
export const offerConditionsFor=(shop,request)=>OFFER_CONDITIONS.filter(c=>shopConditions(shop).includes(conditionGroup(c))&&(request?.condition==='ნებისმიერი'||!request?.condition||conditionGroup(c)===request.condition));
