using Lib;

namespace App.MTests;

[TestClass]
public sealed class CalculatorTests
{
    [TestMethod]
    public void Adds() => Assert.AreEqual(3, Calculator.Add(1, 2));

    [TestMethod]
    public void FailsOnPurpose() => Assert.AreEqual(5, Calculator.Add(2, 2));

    [TestMethod, Ignore]
    public void Skipped() { }

    [TestMethod]
    [DataRow(4, 2, 2)]
    [DataRow(9, 3, 3)]
    public void Divides(int a, int b, int expected) => Assert.AreEqual(expected, Calculator.Divide(a, b));
}
