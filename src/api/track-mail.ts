import {Hono} from 'hono'
import {getConnInfo} from 'hono/bun'    
import Track from '../model/track.model';
import { promises as fs } from 'fs';

const app = new Hono()

let imageBuffer: Buffer;
(async () => {
    try {
     imageBuffer = await fs.readFile(__dirname + "/assets/images.png");
    }catch (error) {
     console.log(error);
    }
})();

app.get('/track-mail/:id', async (c) => {
    const id= c.req.param('id');
    const userIP = c.req.raw.headers.get('true-client-ip') || c.req.raw.headers.get('cf-connecting-ip')  || getConnInfo(c).remote.address || "0.0.0.0";

    // check
    if(!id) return c.json({ error: "Tracking ID is required" });

    // update data in db
    try {
        const track = await Track.findOne({ trackingId: id });
        if(!track) return c.json({ error: "Tracking ID not found" })

        // check if user already opened the mail
        if(!track.userIPs.includes(userIP)){
            track.userIPs.push(userIP)
            track.opens += 1
            await track.save()
        }
        return new Response(imageBuffer, {
            headers:{
                "Content-Type": "image/png",
                "Content-Length": imageBuffer.length.toString()
        }
        });

    } catch (error) {
        console.log(error);
        return c.json({ error: "Failed to track mail" });
    }
});

export default app