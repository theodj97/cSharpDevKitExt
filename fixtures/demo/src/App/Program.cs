using Lib;

var total = 0;
for (var i = 1; i <= 3; i++)
{
    total = Calculator.Add(total, i);
}
Console.WriteLine($"Total: {total} env={Environment.GetEnvironmentVariable("DEMO_ENV")}");
