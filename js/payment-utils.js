export function sbsTransferDescription(orderId){
 const compactOrderId=String(orderId).replace(/[^a-z0-9]/gi,'').toUpperCase();
 return 'SBS DH'+(compactOrderId.length>16?compactOrderId.slice(-16):compactOrderId);
}
