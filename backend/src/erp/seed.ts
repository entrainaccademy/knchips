export const seed: Record<string, Array<Record<string, string | number>>> = {
  ledger: [],
  expenses: [{id:"EXP-101",category:"Transport",description:"Fuel expense",date:"2026-12-31",amount:650}],
  users: [
    {id:"U1",name:"Demo Administrator",email:"—",role:"Super Admin",status:"Active"},
    {id:"U2",name:"Production Supervisor",email:"—",role:"Production Staff",status:"Active"},
    {id:"U3",name:"Warehouse Operator",email:"—",role:"Warehouse Staff",status:"Active"},
    {id:"U4",name:"Accounts Officer",email:"—",role:"Accountant",status:"Active"},
  ],
};
