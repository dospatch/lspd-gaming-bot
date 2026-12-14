const { Client, GatewayIntentBits, REST, Routes, SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const express = require('express');
const token = process.env.DISCORD_TOKEN, clientId = process.env.CLIENT_ID, guildId = process.env.GUILD_ID, suggestionsChannelId = process.env.SUGGESTIONS_CHANNEL_ID;
if (!token || !clientId) { console.error('Missing DISCORD_TOKEN or CLIENT_ID'); process.exit(1); }
const commands = [
 new SlashCommandBuilder().setName('lspd-help').setDescription('Show LSPD Gaming bot commands'),
 new SlashCommandBuilder().setName('lspd-about').setDescription('Learn about LSPD Gaming'),
 new SlashCommandBuilder().setName('mod-guide').setDescription('Show a basic moderator guide'),
 new SlashCommandBuilder().setName('patrol-ideas').setDescription('Get roleplay patrol scenario ideas'),
 new SlashCommandBuilder().setName('suggest').setDescription('Submit a community suggestion').addStringOption(o=>o.setName('idea').setDescription('Your suggestion').setRequired(true).setMaxLength(1000))
].map(c=>c.toJSON());
const client = new Client({intents:[GatewayIntentBits.Guilds]});
client.once('ready',async()=>{
 console.log('Logged in as '+client.user.tag);
 const rest=new REST({version:'10'}).setToken(token);
 try { if(guildId) { await rest.put(Routes.applicationGuildCommands(clientId,guildId),{body:commands}); console.log('Guild commands registered'); }
 else { await rest.put(Routes.applicationCommands(clientId),{body:commands}); console.log('Global commands registered; they may take a little time to appear'); } }
 catch(e){console.error('Command registration failed:',e);}
});
client.on('interactionCreate',async i=>{
 if(!i.isChatInputCommand())return;
 if(i.commandName==='lspd-help')return i.reply({ephemeral:true,embeds:[new EmbedBuilder().setColor(0x1f4e79).setTitle('🚔 LSPD Gaming Bot Help').setDescription('/lspd-about — Community information\n/mod-guide — Moderator guidance\n/patrol-ideas — Roleplay scenarios\n/suggest — Submit an idea').setFooter({text:'Serve. Protect. Patrol.'})]});
 if(i.commandName==='lspd-about')return i.reply({embeds:[new EmbedBuilder().setColor(0x1f4e79).setTitle('🚔 LSPD Gaming').setDescription('A community for LSPDFR, GTA V law-enforcement roleplay, FiveM, patrol stories, and gaming.\n\n**Serve. Protect. Patrol.**')]});
 if(i.commandName==='mod-guide')return i.reply({ephemeral:true,embeds:[new EmbedBuilder().setColor(0x1f4e79).setTitle('🛡️ Moderator Quick Guide').setDescription('• Stay calm, fair, and respectful.\n• Review context before action.\n• Warn before escalating when appropriate.\n• Document significant moderation actions.\n• Keep staff discussions confidential.\n• Escalate serious concerns to leadership.')]});
 if(i.commandName==='patrol-ideas'){const ideas=['Routine traffic patrol with realistic stops.','Respond to a reckless driver report and gather details.','Coordinate a multi-unit patrol.','Community safety neighborhood patrol.','Practice dispatch communication and radio traffic.'];return i.reply({embeds:[new EmbedBuilder().setColor(0x1f4e79).setTitle('🚓 Patrol Scenario Ideas').setDescription(ideas.map((x,n)=>(n+1)+'. '+x).join('\n'))]});}
 if(i.commandName==='suggest'){const idea=i.options.getString('idea',true),embed=new EmbedBuilder().setColor(0x1f4e79).setTitle('💡 Community Suggestion').setDescription(idea).addFields({name:'Submitted by',value:String(i.user)}).setTimestamp();
 if(suggestionsChannelId){const ch=await client.channels.fetch(suggestionsChannelId).catch(()=>null);if(ch&&ch.isTextBased()){await ch.send({embeds:[embed]});return i.reply({content:'Suggestion submitted. Thanks!',ephemeral:true});}}
 return i.reply({content:'Suggestion received! Configure SUGGESTIONS_CHANNEL_ID in Render to route it to a channel.\n\n'+idea,ephemeral:true});}
});
const app=express();app.get('/',(_req,res)=>res.send('LSPD Gaming Discord bot is running.'));
app.get('/health',(_req,res)=>res.status(client.isReady()?200:503).json({status:client.isReady()?'ok':'starting',botReady:client.isReady()}));
const port=process.env.PORT||10000;app.listen(port,'0.0.0.0',()=>console.log('Health server listening on '+port));
client.login(token).catch(e=>{console.error('Discord login failed:',e);process.exit(1);});