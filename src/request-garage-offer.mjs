export function garageVehicleKey(car){return [car?.brand,car?.model].map(v=>String(v||'').trim().toLowerCase()).join('~')}
export function garageHasVehicle(cars,car){
 const vin=String(car?.vin||'').trim().toUpperCase();
 return cars.some(saved=>garageVehicleKey(saved)===garageVehicleKey(car)||(vin&&String(saved.vin||'').trim().toUpperCase()===vin));
}
export function shouldOfferGarage({cars,car,ready,uid,demo,transport,declined}){
 return Boolean(uid&&!demo&&ready&&transport==='car'&&car.brand&&car.model&&car.year&&!declined&&!garageHasVehicle(cars,car));
}
