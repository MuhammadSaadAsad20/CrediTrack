# Charts for the model evaluation report, drawn from eval.json and the shipped model card.
import json,sys
import matplotlib; matplotlib.use("Agg")
import matplotlib.pyplot as plt
e=json.load(open("eval.json")); m=json.load(open(sys.argv[1]+"/server/model/model.json"))
INK,MUT,G,GRID="#0B1B33","#47566E","#008755","#E1E6ED"
plt.rcParams.update({"font.family":"Segoe UI","font.size":11,"text.color":INK,"axes.labelcolor":MUT,"xtick.color":MUT,"ytick.color":MUT,"axes.edgecolor":GRID,"axes.spines.top":False,"axes.spines.right":False})
def save(f,n): f.savefig(f"fig/{n}.png",dpi=200,bbox_inches="tight",facecolor="white"); plt.close(f)
f,a=plt.subplots(figsize=(6.2,4.6))
for (n,c,s) in [("Logistic regression","#8A97AB","--"),("Random forest","#2A6FDB","-."),("XGBoost",G,"-")]:
    x,y=e["models"][n]["roc"]; a.plot(x,y,s,color=c,lw=2,label=f'{n}, AUC {m["comparison"][n]["auc"]:.3f}')
a.plot([0,1],[0,1],color=GRID,lw=1.5); a.text(.62,.56,"Guessing",color=MUT,rotation=37,fontsize=10)
a.set(xlabel="Borrowers wrongly flagged (share of those who paid)",ylabel="Missed payments caught (recall)",xlim=(0,1),ylim=(0,1.01)); a.grid(color=GRID,lw=.8); a.set_axisbelow(True); a.legend(frameon=False,loc="lower right"); save(f,"roc")
f,a=plt.subplots(figsize=(6.2,4.2)); d=e["deciles"]
a.plot([0,1],[0,1],color="#8A97AB",lw=1.5,ls="--"); a.plot([x[0] for x in d],[x[1] for x in d],"-o",color=G,lw=2,ms=8,mec="white",mew=1.5)
a.text(.60,.70,"Dashed line: perfect match",color=MUT,fontsize=10,ha="right")
a.set(xlabel="Risk the model predicted",ylabel="Share who really missed",xlim=(0,1),ylim=(0,1)); a.xaxis.set_major_formatter(matplotlib.ticker.PercentFormatter(1)); a.yaxis.set_major_formatter(matplotlib.ticker.PercentFormatter(1)); a.grid(color=GRID,lw=.8); a.set_axisbelow(True); save(f,"calibration")
L={"late_days":"Days late right now","due_30_share":"Amount due in 30 days","app_owed_share":"Owed to loan apps","on_time_share":"Share paid on time","new_loans_60":"New loans in 60 days","lenders_open":"Lenders owed at once","debt_cycle":"Debt Cycle found","history_months":"Months of history","payments_made":"Payments made"}
i=list(m["importance"].items())[::-1]; f,a=plt.subplots(figsize=(6.4,3.6)); a.barh([L[k] for k,_ in i],[v*100 for _,v in i],color=G,height=.55)
for y,(k,v) in enumerate(i): a.text(v*100+.3,y,f"{v*100:.1f}",va="center",color=INK)
a.set(xlabel="Average effect on the predicted risk, in percentage points"); a.spines["left"].set_visible(False); a.tick_params(length=0); a.grid(axis="x",color=GRID,lw=.8); a.set_axisbelow(True); save(f,"importance")
print(m["metrics"],m["train_rows"],m["trees"]); print({k:v["validation_auc"] for k,v in m["comparison"].items()})
