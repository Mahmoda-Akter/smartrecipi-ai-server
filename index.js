const dns = require("node:dns");
dns.setServers(["8.8.8.8", "8.8.4.4"]);

const express = require('express')
const dontenv = require('dotenv')
const cors = require('cors')
const { MongoClient, ServerApiVersion, ObjectId } = require('mongodb');
const { GoogleGenAI } = require("@google/genai");
// const { createRemoteJWKSet, jwtVerify } = require("jose-cjs");
dontenv.config()
const uri = process.env.MONGO_URI
const app = express()

const ai = new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY,
});



const PORT = process.env.PORT
app.use(cors())
app.use(express.json())



const client = new MongoClient(uri, {
    serverApi: {
        version: ServerApiVersion.v1,
        strict: true,
        deprecationErrors: true,
    }
});

async function run() {
    try {
        // Connect the client to the server	(optional starting in v4.7)
        // await client.connect();
        const db = client.db("smartrecipiai")
        const recipesCollection = db.collection("recipes");


        app.post("/recipes", async (req, res) => {
            const recipe = req.body;

            recipe.createdAt = new Date();

            const result = await recipesCollection.insertOne(recipe);

            res.send(result);
        });

        app.get("/recipes", async (req, res) => {
            try {
                const recipes = await recipesCollection.find().toArray();

                res.status(200).json(recipes);

            } catch (error) {
                console.log(error);
                res.status(500).json({
                    message: "Failed to fetch recipes"
                });
            }
        });

        // const { ObjectId } = require("mongodb"); to do

        app.get("/recipes/:id", async (req, res) => {
            try {
                const { id } = req.params;

                const recipe = await recipesCollection.findOne({
                    _id: new ObjectId(id),
                });

                if (!recipe) {
                    return res.status(404).send({
                        message: "Recipe not found",
                    });
                }

                res.send(recipe);
            } catch (error) {
                console.log(error);
                res.status(500).send({
                    message: "Failed to fetch recipe",
                });
            }
        });

        // delete api for recipi
        app.delete("/recipes/:id", async (req, res) => {
            try {
                const { id } = req.params;

                const result = await recipesCollection.deleteOne({
                    _id: new ObjectId(id),
                });

                if (result.deletedCount === 0) {
                    return res.status(404).json({
                        message: "Recipe not found",
                    });
                }

                res.status(200).json({
                    success: true,
                    message: "Recipe deleted successfully",
                });
            } catch (error) {
                console.log(error);

                res.status(500).json({
                    success: false,
                    message: "Failed to delete recipe",
                });
            }
        });

        app.post("/ai/recipe", async (req, res) => {
            try {
                const {
                    ingredients,
                    cuisine,
                    diet,
                    cookingTime,
                    servings,
                } = req.body;

                if (
                    !ingredients ||
                    !cuisine ||
                    !diet ||
                    !cookingTime ||
                    !servings
                ) {
                    return res.status(400).json({
                        success: false,
                        message: "All fields are required",
                    });
                }

                const prompt = `
You are a professional chef.

Generate a concise and easy-to-read recipe.

Recipe Details:
- Ingredients: ${ingredients}
- Cuisine: ${cuisine}
- Diet Preference: ${diet}
- Cooking Time: ${cookingTime} minutes
- Servings: ${servings}

Requirements:
- Maximum 100 words.
- Use primarily the user's ingredients.
- Add only essential pantry ingredients if necessary (salt, pepper, oil, spices).
- Maximum 5–7 ingredients.
- Maximum 4 short cooking steps.
- Include 1 cooking tip.
- Show nutrition in one line only.

Return the response in this format:

🍽️ Recipe Title

📝 Ingredients

👨‍🍳 Instructions

💡 Cooking Tip

🥗 Nutrition
`;

                const response = await ai.models.generateContent({
                    model: 'gemini-3.5-flash',
                    contents: prompt,
                });

                res.status(200).json({
                    success: true,
                    recipe: response.text,
                });
            } catch (error) {
                console.log(error);

                res.status(500).json({
                    success: false,
                    message: "Failed to generate recipe",
                });
            }
        });

        app.post("/ai/meal-plan", async (req, res) => {
            try {
                const {
                    goal,
                    diet,
                    budget,
                    mealsPerDay,
                    allergies,
                } = req.body;

                if (
                    !goal ||
                    !diet ||
                    !budget ||
                    !mealsPerDay
                ) {
                    return res.status(400).json({
                        success: false,
                        message: "Goal, diet, budget and meals per day are required",
                    });
                }

                const prompt = `
You are an expert nutritionist and meal planner.

Create a personalized one-day meal plan.

User Information:
- Goal: ${goal}
- Diet: ${diet}
- Budget: ${budget}
- Meals Per Day: ${mealsPerDay}
- Allergies / Foods to Avoid: ${allergies || "None"}

Requirements:
- Keep the plan practical and affordable.
- Suggest breakfast, lunch, dinner and snacks.
- Mention estimated calories for each meal.
- Include total daily calories.
- Give 3 healthy tips.
- Keep the response under 250 words.

Return exactly in this format:

🥣 Breakfast
...

🍛 Lunch
...

🍽️ Dinner
...

🥜 Snacks
...

🔥 Total Daily Calories

💪 Healthy Tips
`;

                const response = await ai.models.generateContent({
                    model: 'gemini-3.5-flash',
                    contents: prompt,
                });

                res.status(200).json({
                    success: true,
                    mealPlan: response.text,
                });

            } catch (error) {
                console.log(error);

                res.status(500).json({
                    success: false,
                    message: "Failed to generate meal plan",
                });
            }
        });
        // Send a ping to confirm a successful connection
        // await client.db("admin").command({ ping: 1 });
        console.log("Pinged your deployment. You successfully connected to MongoDB!");
    } finally {
        // Ensures that the client will close when you finish/error
        // await client.close();
    }
}
run().catch(console.dir);

app.get('/', (req, res) => {
    res.send('Hello Smartrecpiai!')
})

app.listen(PORT, () => {
    console.log(`Example app listening on port ${PORT}`)
})