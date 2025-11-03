console.log("🚀 Starting monitoring service...");
// await startMonitoring({
// websocketUrl:
// "wss://polygon-mainnet.infura.io/ws/v3/082ca91a34c549508e909cc3a3f70bf1",
// apiUrl:
// "https://polygon-mainnet.infura.io/v3/082ca91a34c549508e909cc3a3f70bf1",
// apiKey: "082ca91a34c549508e909cc3a3f70bf1",
// });

    // const txDetails = await getTransactionDetails(
    //   "0xf2de30abab12962908b426463157632ae10016d3ed189a108b02822bf6cadaae"
    // );
    // console.log("txDetails", txDetails);
    console.log("✅ Monitoring service started successfully");

} catch (error) {
console.error(
"❌ Failed to start monitoring service:",
(error as Error).message
);
}

Hey there we are working on polymarket copy trading platform, we want to apply copy trading session, which is already applied, where as i just get to know, if we have any order on polymarket, we can close that order too! but our systemm is not currently listeing this! we are only BUYING order, so now we wanna implement the SELL, if user sold the order position he own, he will sell that on our side too! This whole work should be done using login, of getting trades, and fetching trades via their information like theit assert id, and some other like trader proxy address, so we can have a look at database checking, whether we have copiedTrade on that particular order (where we had reversal or he sold the position now) COPY trading on polymarket is still fucking bad, as we are unable too know what is SELL OR BUY, because they have direction as BUY SELL , But if you know nicelu about this let me know, I am attaching some logs to help you!
